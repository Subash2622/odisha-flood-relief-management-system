package com.odisha.floodrelief.repository;

// Subash Chandra Sahoo
// Software Engineer
// Odisha Flood Relief & NGO Management System
// Copyright (c) 2026 Subash Chandra Sahoo. All rights reserved.

import com.odisha.floodrelief.entity.FloodReport;
import com.odisha.floodrelief.entity.enums.FloodReportStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FloodReportRepository extends JpaRepository<FloodReport, Long> {

    Page<FloodReport> findByStatus(FloodReportStatus status, Pageable pageable);

    long countByStatus(FloodReportStatus status);

    @Query("SELECT f.district, COUNT(f) FROM FloodReport f GROUP BY f.district")
    List<Object[]> countByDistrict();

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE FloodReport f SET f.user = null WHERE f.user.id = :userId")
    int clearUserReference(@Param("userId") Long userId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE FloodReport f SET f.handledBy = null WHERE f.handledBy.id = :userId")
    int clearHandledByReference(@Param("userId") Long userId);
}
