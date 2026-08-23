package com.odisha.floodrelief.repository;

// Subash Chandra Sahoo
// Software Engineer
// Odisha Flood Relief & NGO Management System
// Copyright (c) 2026 Subash Chandra Sahoo. All rights reserved.

import com.odisha.floodrelief.entity.HomePopup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface HomePopupRepository extends JpaRepository<HomePopup, Long> {

    List<HomePopup> findByIsActiveTrueOrderByPriorityDescCreatedAtDesc();

    List<HomePopup> findAllByOrderByCreatedAtDesc();

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE HomePopup h SET h.createdBy = null WHERE h.createdBy.id = :userId")
    int clearCreatedByReference(@Param("userId") Long userId);
}
