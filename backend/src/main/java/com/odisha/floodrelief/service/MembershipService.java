package com.odisha.floodrelief.service;

// Subash Chandra Sahoo
// Software Engineer
// Odisha Flood Relief & NGO Management System
// Copyright (c) 2026 Subash Chandra Sahoo. All rights reserved.

import com.odisha.floodrelief.dto.response.MemberResponse;
import com.odisha.floodrelief.entity.Member;
import com.odisha.floodrelief.entity.MembershipCard;
import com.odisha.floodrelief.entity.Notification;
import com.odisha.floodrelief.entity.Role;
import com.odisha.floodrelief.entity.User;
import com.odisha.floodrelief.entity.enums.ApprovalStatus;
import com.odisha.floodrelief.entity.enums.RoleName;
import com.odisha.floodrelief.exception.BadRequestException;
import com.odisha.floodrelief.exception.ResourceNotFoundException;
import com.odisha.floodrelief.repository.MemberRepository;
import com.odisha.floodrelief.repository.MembershipCardRepository;
import com.odisha.floodrelief.repository.NotificationRepository;
import com.odisha.floodrelief.repository.RoleRepository;
import com.odisha.floodrelief.repository.UserRepository;
import com.odisha.floodrelief.security.UserPrincipal;
import com.odisha.floodrelief.util.AuditLogUtil;
import com.odisha.floodrelief.util.IdGeneratorUtil;
import com.odisha.floodrelief.util.PdfUtil;
import com.odisha.floodrelief.util.QrCodeUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class MembershipService {

    private final MemberRepository memberRepository;
    private final MembershipCardRepository membershipCardRepository;
    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final NotificationRepository notificationRepository;
    private final IdGeneratorUtil idGeneratorUtil;
    private final QrCodeUtil qrCodeUtil;
    private final PdfUtil pdfUtil;
    private final AuditLogUtil auditLogUtil;

    @Transactional
    public MemberResponse applyMembership() {
        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (memberRepository.findByUserId(user.getId()).isPresent()) {
            throw new BadRequestException("Membership application already exists");
        }

        Member member = Member.builder()
                .user(user)
                .membershipId(idGeneratorUtil.generateMembershipId())
                .status(ApprovalStatus.PENDING)
                .build();

        Member saved = memberRepository.save(member);
        log.info("MEMBERSHIP applied: membershipId={} user={}", saved.getMembershipId(), user.getUsername());
        return mapToResponse(saved);
    }

    @Transactional
    public MemberResponse approveMembership(Long memberId) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found"));

        member.setStatus(ApprovalStatus.APPROVED);
        member.setValidFrom(LocalDate.now());
        member.setValidUntil(LocalDate.now().plusYears(1));

        String qrPath = qrCodeUtil.generateQrCode("MEMBER:" + member.getMembershipId(), member.getMembershipId());
        member.setQrCodePath(qrPath);

        Role memberRole = roleRepository.findByName(RoleName.ROLE_MEMBER)
                .orElseThrow(() -> new ResourceNotFoundException("Member role not found"));
        User user = member.getUser();
        if (user == null) {
            throw new ResourceNotFoundException("User linked to membership not found");
        }
        user.getRoles().add(memberRole);
        userRepository.save(user);

        member = memberRepository.save(member);
        log.info("MEMBERSHIP approved: membershipId={} user={}", member.getMembershipId(), user.getUsername());

        String pdfPath = pdfUtil.generateMembershipCard(
                member.getMembershipId(),
                user.getFullName(),
                member.getValidUntil().toString(),
                user.getProfileImage()
        );

        MembershipCard card = MembershipCard.builder()
                .member(member)
                .cardNumber(member.getMembershipId())
                .qrCodePath(qrPath)
                .pdfPath(pdfPath)
                .issuedDate(LocalDate.now())
                .expiryDate(member.getValidUntil())
                .build();
        membershipCardRepository.save(card);

        sendNotification(user, "Membership Approved",
                "Your membership has been approved. Membership ID: " + member.getMembershipId(),
                "MEMBERSHIP");

        auditLogUtil.log(user, "APPROVE_MEMBERSHIP", "Member", member.getId(), "Membership approved");
        return mapToResponse(member);
    }

    @Transactional
    public MemberResponse renewMembership() {
        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        Member member = memberRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Membership not found"));

        if (member.getStatus() != ApprovalStatus.APPROVED) {
            throw new BadRequestException("Only approved members can renew");
        }

        member.setValidUntil(LocalDate.now().plusYears(1));
        member.setStatus(ApprovalStatus.PENDING);
        return mapToResponse(memberRepository.save(member));
    }

    @Transactional
    public MemberResponse rejectMembership(Long memberId) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found"));
        member.setStatus(ApprovalStatus.REJECTED);
        removeMemberRole(member.getUser());
        member = memberRepository.save(member);
        sendNotification(member.getUser(), "Membership Rejected",
                "Your membership application was rejected.", "MEMBERSHIP");
        log.info("MEMBERSHIP rejected: id={}", memberId);
        return mapToResponse(member);
    }

    @Transactional
    public MemberResponse removeMembership(Long memberId) {
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found"));
        User user = member.getUser();
        removeMemberRole(user);

        Optional<MembershipCard> existingCard = membershipCardRepository.findByMemberId(member.getId());
        if (existingCard.isPresent()) {
            membershipCardRepository.delete(existingCard.get());
        }

        memberRepository.delete(member);
        sendNotification(user, "Membership Removed",
                "Your NGO membership has been removed by admin/CEO.", "MEMBERSHIP");
        log.info("MEMBERSHIP removed: id={} user={}", memberId, user != null ? user.getUsername() : "unknown");

        return MemberResponse.builder()
                .id(memberId)
                .fullName(user != null ? user.getFullName() : null)
                .email(user != null ? user.getEmail() : null)
                .status(ApprovalStatus.REJECTED)
                .build();
    }

    @Transactional
    public MemberResponse extendMembership(Long memberId, int months) {
        if (months < 1 || months > 60) {
            throw new BadRequestException("Extension months must be between 1 and 60");
        }
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found"));
        if (member.getStatus() != ApprovalStatus.APPROVED) {
            throw new BadRequestException("Only approved memberships can be extended");
        }

        LocalDate base = member.getValidUntil() != null && member.getValidUntil().isAfter(LocalDate.now())
                ? member.getValidUntil()
                : LocalDate.now();
        LocalDate newValidUntil = base.plusMonths(months);
        member.setValidUntil(newValidUntil);
        if (member.getValidFrom() == null) {
            member.setValidFrom(LocalDate.now());
        }
        Member saved = memberRepository.save(member);

        Optional<MembershipCard> cardOpt = membershipCardRepository.findByMemberId(saved.getId());
        if (cardOpt.isPresent()) {
            MembershipCard card = cardOpt.get();
            card.setExpiryDate(newValidUntil);
            membershipCardRepository.save(card);
        }

        sendNotification(saved.getUser(), "Membership Extended",
                "Your membership has been extended until " + newValidUntil + ".", "MEMBERSHIP");
        log.info("MEMBERSHIP extended: id={} until={}", memberId, newValidUntil);
        return mapToResponse(saved);
    }

    private void removeMemberRole(User user) {
        if (user == null || user.getRoles() == null) {
            return;
        }
        user.getRoles().removeIf(r -> r.getName() == RoleName.ROLE_MEMBER);
        userRepository.save(user);
    }

    private void sendNotification(User user, String title, String message, String type) {
        if (user == null) {
            return;
        }
        notificationRepository.save(Notification.builder()
                .user(user)
                .title(title)
                .message(message)
                .type(type)
                .build());
    }

    public MemberResponse getMyMembership() {
        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return memberRepository.findByUserId(principal.getId())
                .map(this::mapToResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Membership not found"));
    }

    public Page<MemberResponse> getAllMembers(Pageable pageable) {
        return memberRepository.findAll(pageable).map(this::mapToResponse);
    }

    public Page<MemberResponse> getPendingMembers(Pageable pageable) {
        return memberRepository.findByStatus(ApprovalStatus.PENDING, pageable).map(this::mapToResponse);
    }

    public byte[] getMyMembershipCardPdf() {
        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        Member member = memberRepository.findByUserId(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Membership not found"));
        if (member.getStatus() != ApprovalStatus.APPROVED) {
            throw new BadRequestException("Membership card available only after approval");
        }
        try {
            MembershipCard card = membershipCardRepository.findByMemberId(member.getId()).orElse(null);
            User user = member.getUser();
            String pdfPath = pdfUtil.generateMembershipCard(
                    member.getMembershipId(),
                    user != null ? user.getFullName() : "",
                    member.getValidUntil() != null ? member.getValidUntil().toString() : "",
                    user != null ? user.getProfileImage() : null);
            if (card != null) {
                card.setPdfPath(pdfPath);
                membershipCardRepository.save(card);
            }
            byte[] bytes = pdfUtil.readFileBytes(pdfPath);
            if (bytes == null) {
                throw new BadRequestException("Unable to generate membership card");
            }
            return bytes;
        } catch (BadRequestException e) {
            throw e;
        } catch (Exception e) {
            log.error("Unable to download membership card", e);
            throw new BadRequestException("Unable to download membership card");
        }
    }

    private MemberResponse mapToResponse(Member member) {
        User user = member.getUser();
        return MemberResponse.builder()
                .id(member.getId())
                .membershipId(member.getMembershipId())
                .fullName(user != null ? user.getFullName() : null)
                .email(user != null ? user.getEmail() : null)
                .profileImage(user != null ? user.getProfileImage() : null)
                .status(member.getStatus())
                .validFrom(member.getValidFrom())
                .validUntil(member.getValidUntil())
                .qrCodePath(member.getQrCodePath())
                .createdAt(member.getCreatedAt())
                .build();
    }
}
