package com.vamsi.incident_management.service.impl;

import com.vamsi.incident_management.dto.*;
import com.vamsi.incident_management.entity.*;
import com.vamsi.incident_management.event.*;
import com.vamsi.incident_management.exception.ResourceNotFoundException;
import com.vamsi.incident_management.repository.*;
import com.vamsi.incident_management.security.IncidentAccess;
import com.vamsi.incident_management.service.IncidentService;

import lombok.RequiredArgsConstructor;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.data.domain.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.criteria.Predicate;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class IncidentServiceImpl implements IncidentService {

    private final IncidentAccess access;
    private final IncidentRepository repository;
    private final IncidentAuditRepository auditRepository;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher publisher;

    // ================= CREATE INCIDENT =================
    @Override
    @Transactional
    public IncidentResponse createIncident(IncidentRequest request) {

        // Validate assignment based on logged-in user
        String assignedUsername =
                access.assignee(request.getAssignedTo());

        User assignedUser = userRepository
                .findByUsername(assignedUsername)
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "User",
                                "username",
                                assignedUsername
                        )
                );

        LocalDateTime now = LocalDateTime.now();

        // Calculate SLA
        int slaMinutes =
                (request.getSlaMinutes() != null &&
                        request.getSlaMinutes() > 0)
                        ? request.getSlaMinutes()
                        : getDefaultSlaMinutes(request.getPriority());

        LocalDateTime dueAt = now.plusMinutes(slaMinutes);

        // Build incident
        Incident incident = Incident.builder()
                .title(request.getTitle())
                .description(request.getDescription())
                .priority(request.getPriority())
                .status(Status.OPEN)
                .assignedTo(assignedUser)
                .createdAt(now)
                .updatedAt(now)
                .dueAt(dueAt)
                .breached(false)
                .build();

        // Save incident
        Incident saved = repository.save(incident);

        // Publish incident creation event
        publisher.publishEvent(
                new IncidentCreatedEvent(saved)
        );

        return mapToResponse(saved);
    }

    // ================= GET ALL INCIDENTS =================
    @Override
    public Page<IncidentResponse> getAllIncidents(
            Status status,
            Priority priority,
            Boolean breached,
            Pageable pageable) {

        Specification<Incident> spec = (root, query, cb) -> {

            List<Predicate> predicates = new ArrayList<>();

            // Status filter
            if (status != null) {
                predicates.add(
                        cb.equal(root.get("status"), status)
                );
            }

            // Priority filter
            if (priority != null) {
                predicates.add(
                        cb.equal(root.get("priority"), priority)
                );
            }

            // SLA breach filter
            if (breached != null) {
                predicates.add(
                        cb.equal(root.get("breached"), breached)
                );
            }

            return cb.and(
                    predicates.toArray(new Predicate[0])
            );
        };

        // Apply role-based visibility and existing filters
        return repository.findAll(
                        access.visible().and(spec),
                        pageable
                )
                .map(this::mapToResponse);
    }

    // ================= GET INCIDENT BY ID =================
    @Override
    @Transactional(readOnly = true)
    public IncidentResponse getIncidentById(Long id) {

        Incident incident = requireVisibleIncident(id);

        return mapToResponse(incident);
    }

    // ================= UPDATE INCIDENT =================
    @Override
    @Transactional
    @PreAuthorize("hasRole('ADMIN')")
    public IncidentResponse updateIncident(
            Long id,
            IncidentRequest request) {

        Incident incident = requireVisibleIncident(id);

        incident.setTitle(request.getTitle());
        incident.setDescription(request.getDescription());
        incident.setPriority(request.getPriority());
        incident.setUpdatedAt(LocalDateTime.now());

        return mapToResponse(
                repository.save(incident)
        );
    }

    // ================= STATUS UPDATE =================
    @Override
    @Transactional
    public IncidentResponse updateIncidentStatus(
            Long id,
            Status status) {

        // Verify incident ownership
        Incident incident = requireVisibleIncident(id);

        Status old = incident.getStatus();

        // Validate status transition
        validateStatusTransition(old, status);

        // Save audit history
        if (old != status) {

            auditRepository.save(
                    IncidentAudit.builder()
                            .incidentId(id)
                            .oldStatus(old)
                            .newStatus(status)
                            .changedAt(LocalDateTime.now())
                            .build()
            );
        }

        incident.setStatus(status);
        incident.setUpdatedAt(LocalDateTime.now());

        return mapToResponse(
                repository.save(incident)
        );
    }

    // ================= AUDIT HISTORY =================
    @Override
    @PreAuthorize("hasRole('ADMIN')")
    public List<IncidentAuditResponse> getAuditHistory(Long id) {

        throw new UnsupportedOperationException(
                "Audit not implemented"
        );
    }

    // ================= INCIDENT ACCESS VALIDATION =================
    private Incident requireVisibleIncident(Long id) {

        return repository.findOne(
                        access.visible().and(
                                (root, query, cb) ->
                                        cb.equal(
                                                root.get("id"),
                                                id
                                        )
                        )
                )
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "Incident",
                                "id",
                                id
                        )
                );
    }

    // ================= STATUS TRANSITION VALIDATION =================
    private void validateStatusTransition(
            Status current,
            Status next) {

        if (current == next) {
            return;
        }

        switch (current) {

            case OPEN -> {

                if (next != Status.IN_PROGRESS) {

                    throw new IllegalArgumentException(
                            "OPEN → only IN_PROGRESS allowed"
                    );
                }
            }

            case IN_PROGRESS -> {

                if (next != Status.RESOLVED) {

                    throw new IllegalArgumentException(
                            "IN_PROGRESS → only RESOLVED allowed"
                    );
                }
            }

            case RESOLVED -> {

                if (next != Status.CLOSED) {

                    throw new IllegalArgumentException(
                            "RESOLVED → only CLOSED allowed"
                    );
                }
            }

            case CLOSED -> throw new IllegalArgumentException(
                    "CLOSED cannot be changed"
            );
        }
    }

    // ================= ENTITY TO RESPONSE =================
    private IncidentResponse mapToResponse(Incident i) {

        return IncidentResponse.builder()
                .id(i.getId())
                .title(i.getTitle())
                .description(i.getDescription())
                .priority(i.getPriority())
                .status(i.getStatus())
                .createdAt(i.getCreatedAt())
                .updatedAt(i.getUpdatedAt())
                .assignedTo(
                        i.getAssignedTo() != null
                                ? i.getAssignedTo().getUsername()
                                : null
                )
                .breached(i.isBreached())
                .build();
    }

    // ================= DEFAULT SLA CALCULATION =================
    private int getDefaultSlaMinutes(Priority priority) {

        return switch (priority) {

            case HIGH -> 120;

            case MEDIUM -> 360;

            case LOW -> 720;

            default -> 60;
        };
    }
}