package com.vamsi.incident_management.service.impl;

import java.time.LocalDateTime;
import org.springframework.transaction.annotation.Transactional;
import java.util.Map;
import java.util.HashMap;

import com.vamsi.incident_management.repository.IncidentRepository;
import com.vamsi.incident_management.dto.DashboardStatsResponse;
import com.vamsi.incident_management.dto.DashboardSummaryResponse;
import com.vamsi.incident_management.service.DashboardService;
import com.vamsi.incident_management.entity.Status;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class DashboardServiceImpl implements DashboardService {

    private final IncidentRepository incidentRepository;

    @Override
    public DashboardSummaryResponse getDashboard() {

        return DashboardSummaryResponse.builder()
                .totalIncidents(incidentRepository.count())
                .openIncidents(incidentRepository.countByStatus(Status.OPEN))
                .closedIncidents(incidentRepository.countByStatus(Status.CLOSED))
                .resolvedIncidents(incidentRepository.countByStatus(Status.RESOLVED))
                .breachedIncidents(incidentRepository.countByBreached(true))
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardStatsResponse getStats() {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime start = now.toLocalDate().atStartOfDay();
        LocalDateTime end = start.plusDays(1);


        Map<String, Long> statusMap = new HashMap<>();
        Map<String, Long> priorityMap = new HashMap<>();

        // STATUS GROUPING
        for (Object[] row : incidentRepository.countByStatusGroup()) {
            statusMap.put(row[0].toString(), (Long) row[1]);
        }

        // PRIORITY GROUPING
        for (Object[] row : incidentRepository.countByPriorityGroup()) {
            priorityMap.put(row[0].toString(), (Long) row[1]);
        }

        long total = statusMap.values().stream().mapToLong(Long::longValue).sum();

        long opened = incidentRepository.count((root, query, cb) -> cb.and(
                cb.isFalse(root.get("deleted")),
                cb.greaterThanOrEqualTo(root.get("createdAt"), start),
                cb.lessThan(root.get("createdAt"), end)));

        // Match the existing dashboard definition of resolved today.
        long resolved = incidentRepository.count((root, query, cb) -> cb.and(
                cb.isFalse(root.get("deleted")),
                cb.equal(root.get("status"), Status.RESOLVED),
                cb.greaterThanOrEqualTo(root.get("updatedAt"), start),
                cb.lessThan(root.get("updatedAt"), end)));

        long breached = incidentRepository.count((root, query, cb) -> cb.and(
                cb.isFalse(root.get("deleted")),
                root.get("status").in(Status.OPEN, Status.IN_PROGRESS),
                cb.or(cb.isTrue(root.get("breached")), cb.lessThan(root.get("dueAt"), now))));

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