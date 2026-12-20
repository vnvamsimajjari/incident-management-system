package com.vamsi.incident_management.repository;

import com.vamsi.incident_management.entity.Incident;
import com.vamsi.incident_management.entity.Status;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface IncidentRepository
        extends JpaRepository<Incident, Long>,
        JpaSpecificationExecutor<Incident> {

    // ================= PAGINATION + FETCH OPTIMIZATION =================
    @EntityGraph(attributePaths = {"assignedTo"})
    Page<Incident> findAll(
            Specification<Incident> spec,
            Pageable pageable
    );

    // ================= SINGLE INCIDENT =================
    @EntityGraph(attributePaths = {"assignedTo"})
    Optional<Incident> findById(Long id);

    // ================= ACTIVE INCIDENTS =================
    @Query("""
        SELECT i FROM Incident i
        WHERE i.deleted = false
        AND i.status <> com.vamsi.incident_management.entity.Status.RESOLVED
    """)
    List<Incident> findAllActiveIncidents();

    // ================= SLA BREACH =================
    List<Incident> findByBreachedFalseAndDueAtBefore(
            LocalDateTime now
    );

    // ================= ESCALATION =================
    @Query("""
        SELECT i FROM Incident i
        WHERE i.deleted = false
        AND i.status <> com.vamsi.incident_management.entity.Status.RESOLVED
        AND i.dueAt IS NOT NULL
        AND i.dueAt <= :now
        AND (i.escalationLevel IS NULL OR i.escalationLevel < 2)
    """)
    List<Incident> findIncidentsForEscalation(
            @Param("now") LocalDateTime now
    );

    // ================= HELPERS =================
    List<Incident> findByBreachedTrueAndDeletedFalse();

    List<Incident> findByAssignedToUsernameAndDeletedFalse(
            String username
    );

    // ================= COUNT METHODS =================
    long countByStatus(Status status);

    long countByBreached(boolean breached);

    // ================= ROLE-BASED STATUS COUNT =================
    @Query("""
        SELECT i.status, COUNT(i)
        FROM Incident i
        WHERE i.deleted = false
        AND (:owner IS NULL OR i.assignedTo.username = :owner)
        GROUP BY i.status
    """)
    List<Object[]> countByStatusGroup(
            @Param("owner") String owner
    );

    // ================= ROLE-BASED PRIORITY COUNT =================
    @Query("""
        SELECT i.priority, COUNT(i)
        FROM Incident i
        WHERE i.deleted = false
        AND (:owner IS NULL OR i.assignedTo.username = :owner)
        GROUP BY i.priority
    """)
    List<Object[]> countByPriorityGroup(
            @Param("owner") String owner
    );
}