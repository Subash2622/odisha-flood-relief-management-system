package com.odisha.floodrelief.repository;

// Subash Chandra Sahoo
// Software Engineer
// Odisha Flood Relief & NGO Management System
// Copyright (c) 2026 Subash Chandra Sahoo. All rights reserved.

import com.odisha.floodrelief.entity.ReliefDistribution;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ReliefDistributionRepository extends JpaRepository<ReliefDistribution, Long> {

    Page<ReliefDistribution> findByVolunteerId(Long volunteerId, Pageable pageable);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE ReliefDistribution r SET r.distributedBy = null WHERE r.distributedBy.id = :userId")
    int clearDistributedByReference(@Param("userId") Long userId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE ReliefDistribution r SET r.volunteer = null WHERE r.volunteer.id = :volunteerId")
    int clearVolunteerReference(@Param("volunteerId") Long volunteerId);
}
