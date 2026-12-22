package com.store.clothing.repository;

import com.store.clothing.domain.entity.SystemConfig;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SystemConfigRepository extends JpaRepository<SystemConfig, String> {
    List<SystemConfig> findAllByOrderByConfigKeyAsc();
}
