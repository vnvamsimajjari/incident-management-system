package com.vamsi.incident_management.security;

import com.vamsi.incident_management.entity.Incident;
import com.vamsi.incident_management.repository.IncidentAttachmentRepository;
import com.vamsi.incident_management.repository.IncidentRepository;
import com.vamsi.incident_management.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class IncidentAccess {

    private final IncidentRepository incidents;
    private final IncidentAttachmentRepository attachments;
    private final UserRepository users;

    // ================= ROLE CHECK =================
    public String ownerFilter() {

        Authentication auth =
                SecurityContextHolder.getContext()
                        .getAuthentication();

        if (auth != null && auth.isAuthenticated()) {

            // Admin can access all incidents
            if (auth.getAuthorities().stream()
                    .anyMatch(a ->
                            "ROLE_ADMIN".equals(a.getAuthority()))) {

                return null;
            }

            // Engineer can access assigned incidents
            if (auth.getAuthorities().stream()
                    .anyMatch(a ->
                            "ROLE_ENGINEER".equals(a.getAuthority()))) {

                return auth.getName();
            }
        }

        throw new AccessDeniedException(
                "Incident access denied"
        );
    }

    // ================= INCIDENT VISIBILITY =================
    public Specification<Incident> visible() {

        String owner = ownerFilter();

        return (root, query, cb) -> {

            var active = cb.isFalse(root.get("deleted"));

            return owner == null
                    ? active
                    : cb.and(
                    active,
                    cb.equal(
                            root.get("assignedTo")
                                    .get("username"),
                            owner
                    )
            );
        };
    }

    // ================= INCIDENT ACCESS =================
    public boolean canAccess(Long incidentId) {

        return incidentId != null &&
                incidents.exists(
                        visible().and(
                                (root, query, cb) ->
                                        cb.equal(
                                                root.get("id"),
                                                incidentId
                                        )
                        )
                );
    }

    // ================= ATTACHMENT ACCESS =================
    public boolean canDownload(Long attachmentId) {

        return attachments.findById(attachmentId)
                .map(a -> a.getIncident())
                .map(i -> canAccess(i.getId()))
                .orElse(false);
    }

    // ================= NOTIFICATION ACCESS =================
    public boolean canViewNotifications(Long userId) {

        String owner = ownerFilter();

        return owner == null ||
                users.findByUsername(owner)
                        .map(user ->
                                user.getId().equals(userId))
                        .orElse(false);
    }

    // ================= ASSIGNMENT CONTROL =================
    public String assignee(String requested) {

        String owner = ownerFilter();

        if (owner != null && !owner.equals(requested)) {

            throw new AccessDeniedException(
                    "Engineers can only assign incidents to themselves"
            );
        }

        return owner == null ? requested : owner;
    }
}