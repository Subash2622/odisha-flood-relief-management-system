package com.odisha.floodrelief.service;

// Subash Chandra Sahoo
// Software Engineer
// Odisha Flood Relief & NGO Management System
// Copyright (c) 2026 Subash Chandra Sahoo. All rights reserved.

import com.odisha.floodrelief.dto.response.UserResponse;
import com.odisha.floodrelief.entity.Notification;
import com.odisha.floodrelief.entity.Role;
import com.odisha.floodrelief.entity.User;
import com.odisha.floodrelief.entity.enums.RoleName;
import com.odisha.floodrelief.exception.BadRequestException;
import com.odisha.floodrelief.exception.ResourceNotFoundException;
import com.odisha.floodrelief.repository.AnnouncementRepository;
import com.odisha.floodrelief.repository.AuditLogRepository;
import com.odisha.floodrelief.repository.CampaignRepository;
import com.odisha.floodrelief.repository.DonationRepository;
import com.odisha.floodrelief.repository.FloodReportRepository;
import com.odisha.floodrelief.repository.HomePopupRepository;
import com.odisha.floodrelief.repository.MemberRepository;
import com.odisha.floodrelief.repository.MembershipCardRepository;
import com.odisha.floodrelief.repository.NotificationRepository;
import com.odisha.floodrelief.repository.PasswordResetOtpRepository;
import com.odisha.floodrelief.repository.ReliefDistributionRepository;
import com.odisha.floodrelief.repository.RoleRepository;
import com.odisha.floodrelief.repository.UserRepository;
import com.odisha.floodrelief.repository.VolunteerRepository;
import com.odisha.floodrelief.security.UserPrincipal;
import com.odisha.floodrelief.util.AuditLogUtil;
import com.odisha.floodrelief.util.FileStorageUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashSet;
import java.util.Set;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final MemberRepository memberRepository;
    private final MembershipCardRepository membershipCardRepository;
    private final VolunteerRepository volunteerRepository;
    private final NotificationRepository notificationRepository;
    private final PasswordResetOtpRepository passwordResetOtpRepository;
    private final DonationRepository donationRepository;
    private final FloodReportRepository floodReportRepository;
    private final AuditLogRepository auditLogRepository;
    private final CampaignRepository campaignRepository;
    private final AnnouncementRepository announcementRepository;
    private final HomePopupRepository homePopupRepository;
    private final ReliefDistributionRepository reliefDistributionRepository;
    private final AuthService authService;
    private final PasswordEncoder passwordEncoder;
    private final FileStorageUtil fileStorageUtil;
    private final AuditLogUtil auditLogUtil;

    public Page<UserResponse> getAllUsers(Pageable pageable) {
        return userRepository.findAllByOrderByCreatedAtDesc(pageable).map(this::toDetailedUserResponse);
    }

    public Page<UserResponse> searchUsers(String keyword, Pageable pageable) {
        return userRepository.searchUsers(keyword, pageable).map(this::toDetailedUserResponse);
    }

    public UserResponse getUserById(Long id) {
        return toDetailedUserResponse(userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found")));
    }

    private UserResponse toDetailedUserResponse(User user) {
        UserResponse response = authService.mapToUserResponse(user);
        memberRepository.findByUserId(user.getId())
                .ifPresent(member -> response.setMembershipStatus(member.getStatus().name()));
        volunteerRepository.findByUserId(user.getId())
                .ifPresent(volunteer -> response.setVolunteerStatus(volunteer.getStatus().name()));
        return response;
    }

    @Transactional
    public UserResponse updateProfile(String fullName, String phone, String address, MultipartFile profileImage) {
        UserPrincipal principal = (UserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (fullName != null) user.setFullName(fullName);
        if (phone != null) user.setPhone(phone);
        if (address != null) user.setAddress(address);
        if (profileImage != null && !profileImage.isEmpty()) {
            user.setProfileImage(fileStorageUtil.storeFile(profileImage, "profiles"));
        }

        return authService.mapToUserResponse(userRepository.save(user));
    }

    @Transactional
    public UserResponse createAdmin(String username, String email, String password, String fullName) {
        if (userRepository.existsByUsername(username)) {
            throw new BadRequestException("Username already taken");
        }

        Role adminRole = roleRepository.findByName(RoleName.ROLE_ADMIN)
                .orElseThrow(() -> new ResourceNotFoundException("Admin role not found"));

        Set<Role> roles = new HashSet<>();
        roles.add(adminRole);

        User admin = User.builder()
                .username(username)
                .email(email)
                .password(passwordEncoder.encode(password))
                .fullName(fullName)
                .roles(roles)
                .enabled(true)
                .build();

        admin = userRepository.save(admin);
        auditLogUtil.log(admin, "CREATE_ADMIN", "User", admin.getId(), "Admin created");
        return authService.mapToUserResponse(admin);
    }

    @Transactional
    public void disableUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        ensureNotCeo(user);

        user.setEnabled(false);
        userRepository.save(user);
        auditLogUtil.log(user, "DISABLE_USER", "User", user.getId(), "User disabled by CEO");
    }

    @Transactional
    public void warnUser(Long userId, String message) {
        if (message == null || message.trim().isEmpty()) {
            throw new BadRequestException("Warning message is required");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        ensureNotCeo(user);

        String text = message.trim();
        notificationRepository.save(Notification.builder()
                .user(user)
                .title("Warning from CEO")
                .message(text)
                .type("WARNING")
                .build());

        auditLogUtil.log(user, "WARN_USER", "User", user.getId(), text);
        log.info("CEO warning sent to user id={} username={}", user.getId(), user.getUsername());
    }

    @Transactional
    public void deleteUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        ensureNotCeo(user);

        String username = user.getUsername();
        Long id = user.getId();

        // Remove membership + card
        memberRepository.findByUserId(id).ifPresent(member -> {
            membershipCardRepository.deleteByMemberId(member.getId());
            memberRepository.delete(member);
        });

        // Remove volunteer + unlink relief rows
        volunteerRepository.findByUserId(id).ifPresent(volunteer -> {
            reliefDistributionRepository.clearVolunteerReference(volunteer.getId());
            volunteerRepository.delete(volunteer);
        });

        // Delete owned rows that require a user
        notificationRepository.deleteByUserId(id);
        passwordResetOtpRepository.deleteByUserId(id);

        // Detach optional FK references so history is kept
        donationRepository.clearUserReference(id);
        floodReportRepository.clearUserReference(id);
        floodReportRepository.clearHandledByReference(id);
        auditLogRepository.clearUserReference(id);
        campaignRepository.clearCreatedByReference(id);
        announcementRepository.clearCreatedByReference(id);
        homePopupRepository.clearCreatedByReference(id);
        reliefDistributionRepository.clearDistributedByReference(id);

        user.getRoles().clear();
        userRepository.save(user);
        userRepository.delete(user);

        log.info("CEO deleted user id={} username={}", id, username);
    }

    private void ensureNotCeo(User user) {
        boolean isCeo = user.getRoles().stream()
                .anyMatch(r -> r.getName() == RoleName.ROLE_CEO);
        if (isCeo) {
            throw new BadRequestException("Cannot modify or delete the CEO account");
        }
    }
}
