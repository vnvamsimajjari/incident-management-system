package com.vamsi.incident_management.controller;

import com.vamsi.incident_management.dto.LoginRequest;
import com.vamsi.incident_management.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtUtil jwtUtil;

    @PostMapping("/login")
    public Map<String, String> login(@RequestBody LoginRequest request) {

        Authentication authentication =
                authenticationManager.authenticate(
                        new UsernamePasswordAuthenticationToken(
                                request.getUsername(),
                                request.getPassword()
                        )
                );

        String role = authentication.getAuthorities()
                .iterator().next().getAuthority();

        String token = jwtUtil.generateToken(request.getUsername(), role);

        return Map.of("token", token);
    }
    // ================= CURRENT USER =================
    @GetMapping("/me")
    public Map<String, String> currentUser(
            Authentication authentication) {

        String role = authentication.getAuthorities()
                .iterator()
                .next()
                .getAuthority()
                .replaceFirst("^ROLE_", "");

        return Map.of(
                "username", authentication.getName(),
                "role", role
        );
    }
}
