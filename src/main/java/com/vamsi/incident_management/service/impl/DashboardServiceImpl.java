package com.vamsi.incident_management.service.impl;

import com.vamsi.incident_management.dto.DashboardStatsResponse;
import com.vamsi.incident_management.dto.DashboardSummaryResponse;
import com.vamsi.incident_management.entity.Status;
import com.vamsi.incident_management.repository.IncidentRepository;
import com.vamsi.incident_management.security.IncidentAccess;
import com.vamsi.incident_management.service.DashboardService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DashboardServiceImpl implements DashboardService {

    private final IncidentAccess access;
    private final IncidentRepository incidentRepository;

    // ================= DASHBOARD SUMMARY =================
    @Override
    @Transactional(readOnly = true)
    public DashboardSummaryResponse getDashboard() {

        var stats = getStats();

        var counts = stats.getByStatus();

        return DashboardSummaryResponse.builder()
                .totalIncidents(stats.getTotalIncidents())
                .openIncidents(
                        counts.getOrDefault("OPEN", 0L)
                )
                .closedIncidents(
                        counts.getOrDefault("CLOSED", 0L)
                )
                .resolvedIncidents(
                        counts.getOrDefault("RESOLVED", 0L)
                )
                .breachedIncidents(
                        stats.getBreachedIncidents()
                )
                .build();
    }

    // ================= DASHBOARD STATISTICS =================
    @Override
    @Transactional(readOnly = true)
    public DashboardStatsResponse getStats() {

        // ================= ROLE BASED ACCESS =================
        String owner = access.ownerFilter();

        var visible = access.visible();

        // ================= DATE AND TIME =================
        LocalDateTime now = LocalDateTime.now();

        LocalDateTime start =
                now.toLocalDate().atStartOfDay();

        LocalDateTime end =
                start.plusDays(1);

        // ================= INITIALIZE MAPS =================
        Map<String, Long> statusMap = new HashMap<>();

        Map<String, Long> priorityMap = new HashMap<>();

        // ================= STATUS GROUPING =================
        for (Object[] row :
                incidentRepository.countByStatusGroup(owner)) {

            statusMap.put(
                    row[0].toString(),
                    (Long) row[1]
            );
        }

        // ================= PRIORITY GROUPING =================
        for (Object[] row :
                incidentRepository.countByPriorityGroup(owner)) {

            priorityMap.put(
                    row[0].toString(),
                    (Long) row[1]
            );
        }

        // ================= TOTAL INCIDENTS =================
        long total = statusMap.values()
                .stream()
                .mapToLong(Long::longValue)
                .sum();

        // ================= OPENED TODAY =================
        long opened = incidentRepository.count(
                visible.and((root, query, cb) -> cb.and(

                        cb.greaterThanOrEqualTo(
                                root.get("createdAt"),
                                start
                        ),

                        cb.lessThan(
                                root.get("createdAt"),
                                end
                        )
                ))
        );

        // ================= RESOLVED TODAY =================
        long resolved = incidentRepository.count(
                visible.and((root, query, cb) -> cb.and(

                        cb.equal(
                                root.get("status"),
                                Status.RESOLVED
                        ),

                        cb.greaterThanOrEqualTo(
                                root.get("updatedAt"),
                                start
                        ),

                        cb.lessThan(
                                root.get("updatedAt"),
                                end
                        )
                ))
        );

        // ================= SLA BREACHED =================
        long breached = incidentRepository.count(
                visible.and((root, query, cb) -> cb.and(

                        root.get("status").in(
                                Status.OPEN,
                                Status.IN_PROGRESS
                        ),

                        cb.or(

                                cb.isTrue(
                                        root.get("breached")
                                ),

                                cb.lessThan(
                                        root.get("dueAt"),
                                        now
                                )
                        )
                ))
        );

        // ================= BUILD RESPONSE =================
        return DashboardStatsResponse.builder()
                .totalIncidents(total)
                .openedToday(opened)
                .resolvedToday(resolved)
                .breachedIncidents(breached)
                .byStatus(statusMap)
                .byPriority(priorityMap)
                .build();
    }
}