package com.vamsi.incident_management.config;

import com.vamsi.incident_management.security.JwtAuthenticationFilter;

import lombok.RequiredArgsConstructor;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtFilter;

    // ================= SECURITY FILTER CHAIN =================
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http) throws Exception {

        http

                // Disable CSRF for stateless JWT authentication
                .csrf(csrf -> csrf.disable())

                // Disable default Spring Security login
                .formLogin(form -> form.disable())

                // Disable HTTP Basic authentication
                .httpBasic(basic -> basic.disable())

                // ================= STATELESS SESSION =================
                .sessionManagement(session ->
                        session.sessionCreationPolicy(
                                SessionCreationPolicy.STATELESS
                        )
                )

                // ================= EXCEPTION HANDLING =================
                .exceptionHandling(errors -> errors

                        // 401 - Authentication required
                        .authenticationEntryPoint(
                                (request, response, exception) ->
                                        response.setStatus(401)
                        )

                        // 403 - Permission denied
                        .accessDeniedHandler(
                                (request, response, exception) ->
                                        response.setStatus(403)
                        )
                )

                // ================= AUTHORIZATION RULES =================
                .authorizeHttpRequests(auth -> auth

                        // ================= PUBLIC RESOURCES =================
                        .requestMatchers(
                                "/",
                                "/index.html",
                                "/pages/login.html",
                                "/assets/**",
                                "/css/**",
                                "/js/**",
                                "/favicon.ico"
                        ).permitAll()

                        // ================= LOGIN API =================
                        .requestMatchers(
                                HttpMethod.POST,
                                "/api/auth/login"
                        ).permitAll()

                        // ================= PREFLIGHT REQUESTS =================
                        .requestMatchers(
                                HttpMethod.OPTIONS,
                                "/**"
                        ).permitAll()

                        // ================= HTML PAGES =================
                        // Data access is protected through backend APIs
                        .requestMatchers(
                                "/pages/**"
                        ).permitAll()

                        // ================= ADMIN ONLY =================
                        .requestMatchers(
                                "/api/users/**",
                                "/api/audit/**",
                                "/test-email"
                        ).hasRole("ADMIN")

                        // ================= ADMIN AND ENGINEER =================
                        .requestMatchers(
                                "/api/**",
                                "/attachments/**"
                        ).hasAnyRole(
                                "ADMIN",
                                "ENGINEER"
                        )

                        // ================= OTHER REQUESTS =================
                        .anyRequest().authenticated()
                )

                // ================= JWT FILTER =================
                .addFilterBefore(
                        jwtFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }

    // ================= AUTHENTICATION MANAGER =================
    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration config) throws Exception {

        return config.getAuthenticationManager();
    }
}