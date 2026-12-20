package com.vamsi.incident_management.controller;

import com.vamsi.incident_management.dto.AttachmentResponse;
import com.vamsi.incident_management.entity.IncidentAttachment;
import com.vamsi.incident_management.repository.IncidentAttachmentRepository;
import com.vamsi.incident_management.service.AttachmentService;

import lombok.RequiredArgsConstructor;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/attachments")
@RequiredArgsConstructor
public class AttachmentController {

    private final AttachmentService attachmentService;
    private final IncidentAttachmentRepository attachmentRepository;

    // ================= UPLOAD =================
    @PostMapping("/{incidentId}")
    @PreAuthorize("@incidentAccess.canAccess(#incidentId)")
    public AttachmentResponse uploadAttachment(
            @PathVariable Long incidentId,
            @RequestParam("file") MultipartFile file) {

        return AttachmentResponse.from(
                attachmentService.uploadFile(incidentId, file)
        );
    }

    // ================= LIST =================
    @GetMapping("/{incidentId}")
    @PreAuthorize("@incidentAccess.canAccess(#incidentId)")
    public List<AttachmentResponse> getAttachments(
            @PathVariable Long incidentId) {

        return attachmentService.getAttachments(incidentId)
                .stream()
                .map(AttachmentResponse::from)
                .toList();
    }

    // ================= DOWNLOAD =================
    @GetMapping("/download/{id}")
    @PreAuthorize("@incidentAccess.canDownload(#id)")
    public ResponseEntity<Resource> downloadAttachment(
            @PathVariable Long id) {

        IncidentAttachment attachment =
                attachmentRepository.findById(id).orElse(null);

        if (attachment == null ||
                attachment.getFilePath() == null) {

            return ResponseEntity.notFound().build();
        }

        File file = new File(attachment.getFilePath());

        if (!file.exists()) {
            return ResponseEntity.notFound().build();
        }

        // ================= FILE TYPE =================
        MediaType mediaType =
                MediaType.APPLICATION_OCTET_STREAM;

        if (attachment.getFileType() != null) {

            try {

                mediaType = MediaType.parseMediaType(
                        attachment.getFileType()
                );

            } catch (Exception ignored) {

                // Keep default content type
            }
        }

        // ================= FILE NAME =================
        String downloadName =
                attachment.getFileName() != null
                        ? attachment.getFileName()
                        : "attachment";

        ContentDisposition disposition =
                ContentDisposition.attachment()
                        .filename(
                                downloadName,
                                StandardCharsets.UTF_8
                        )
                        .build();

        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        disposition.toString()
                )
                .contentType(mediaType)
                .body(new FileSystemResource(file));
    }

    // ================= DELETE =================
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public void deleteAttachment(
            @PathVariable Long id) {

        attachmentService.deleteAttachment(id);
    }
}