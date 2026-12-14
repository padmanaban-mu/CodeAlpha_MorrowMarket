package com.codealpha.ecommerce.service;

import com.codealpha.ecommerce.dto.request.LoginRequest;
import com.codealpha.ecommerce.dto.request.RegisterRequest;
import com.codealpha.ecommerce.dto.response.AuthResponse;
import com.codealpha.ecommerce.dto.response.UserResponse;
import com.codealpha.ecommerce.entity.Role;
import com.codealpha.ecommerce.entity.User;
import com.codealpha.ecommerce.exception.DuplicateResourceException;
import com.codealpha.ecommerce.repository.UserRepository;
import com.codealpha.ecommerce.security.CustomUserDetails;
import com.codealpha.ecommerce.security.JwtService;
import java.util.Locale;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles customer registration, credential authentication, and current-user profile retrieval.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new DuplicateResourceException("An account with this email already exists");
        }

        User user = new User();
        user.setFullName(request.fullName().trim());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setRole(Role.CUSTOMER);
        user.setActive(true);

        User saved = userRepository.save(user);
        CustomUserDetails userDetails = new CustomUserDetails(saved);
        return buildAuthResponse(userDetails);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, request.password())
        );

        CustomUserDetails userDetails = (CustomUserDetails) authentication.getPrincipal();
        return buildAuthResponse(userDetails);
    }

    public UserResponse getCurrentUser(CustomUserDetails userDetails) {
        return new UserResponse(
                userDetails.getId(),
                userDetails.getFullName(),
                userDetails.getEmail(),
                userDetails.getRole()
        );
    }

    private AuthResponse buildAuthResponse(CustomUserDetails userDetails) {
        String token = jwtService.generateToken(userDetails);
        return new AuthResponse(
                token,
                "Bearer",
                jwtService.getExpirationMs(),
                getCurrentUser(userDetails)
        );
    }
}
