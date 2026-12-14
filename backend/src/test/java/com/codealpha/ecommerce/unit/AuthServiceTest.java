package com.codealpha.ecommerce.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.codealpha.ecommerce.dto.request.RegisterRequest;
import com.codealpha.ecommerce.dto.response.AuthResponse;
import com.codealpha.ecommerce.entity.Role;
import com.codealpha.ecommerce.entity.User;
import com.codealpha.ecommerce.exception.DuplicateResourceException;
import com.codealpha.ecommerce.repository.UserRepository;
import com.codealpha.ecommerce.security.JwtService;
import com.codealpha.ecommerce.service.AuthService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private AuthenticationManager authenticationManager;
    @Mock
    private JwtService jwtService;

    @InjectMocks
    private AuthService authService;

    @Test
    void register_normalizesEmailHashesPasswordAndAssignsCustomerRole() {
        RegisterRequest request = new RegisterRequest("  Aarav Mehta  ", "  Aarav@Example.COM ", "Secret@123");
        when(userRepository.existsByEmailIgnoreCase("aarav@example.com")).thenReturn(false);
        when(passwordEncoder.encode("Secret@123")).thenReturn("$2a$10$hashedPassword");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
            User saved = invocation.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", 10L);
            return saved;
        });
        when(jwtService.generateToken(any())).thenReturn("mock.jwt.token");
        when(jwtService.getExpirationMs()).thenReturn(3600000L);

        AuthResponse response = authService.register(request);

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());

        User persisted = userCaptor.getValue();
        assertThat(persisted.getEmail()).isEqualTo("aarav@example.com");
        assertThat(persisted.getFullName()).isEqualTo("Aarav Mehta");
        assertThat(persisted.getPasswordHash()).isEqualTo("$2a$10$hashedPassword");
        assertThat(persisted.getRole()).isEqualTo(Role.CUSTOMER);
        assertThat(response.accessToken()).isEqualTo("mock.jwt.token");
        assertThat(response.user().role()).isEqualTo(Role.CUSTOMER);
    }

    @Test
    void register_throwsDuplicateResourceWhenEmailExists() {
        RegisterRequest request = new RegisterRequest("Aarav Mehta", "aarav@example.com", "Secret@123");
        when(userRepository.existsByEmailIgnoreCase("aarav@example.com")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(request))
                .isInstanceOf(DuplicateResourceException.class)
                .hasMessageContaining("already exists");
    }
}
