package com.codealpha.ecommerce.unit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.codealpha.ecommerce.config.AppProperties;
import com.codealpha.ecommerce.entity.Role;
import com.codealpha.ecommerce.entity.User;
import com.codealpha.ecommerce.security.CustomUserDetails;
import com.codealpha.ecommerce.security.JwtService;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class JwtServiceTest {

    private static final String VALID_BASE64_SECRET =
            "VGhpc0lzQVRlc3RPbmx5U2VjcmV0S2V5VGhhdElzQXRMZWFzdDMyQnl0ZXNMb25nMTIzNDU2";

    @Test
    void generateAndValidateToken_succeedsForActiveUser() {
        JwtService jwtService = new JwtService(props(VALID_BASE64_SECRET, 3600000L));
        CustomUserDetails details = userDetails(1L, "customer@example.com", Role.CUSTOMER, true);

        String token = jwtService.generateToken(details);

        assertThat(jwtService.extractEmail(token)).isEqualTo("customer@example.com");
        assertThat(jwtService.isTokenValid(token, details)).isTrue();
    }

    @Test
    void isTokenValid_returnsFalseForDifferentUserOrDisabledAccount() {
        JwtService jwtService = new JwtService(props(VALID_BASE64_SECRET, 3600000L));
        CustomUserDetails original = userDetails(1L, "one@example.com", Role.CUSTOMER, true);
        CustomUserDetails other = userDetails(2L, "two@example.com", Role.CUSTOMER, true);
        CustomUserDetails disabled = userDetails(1L, "one@example.com", Role.CUSTOMER, false);

        String token = jwtService.generateToken(original);

        assertThat(jwtService.isTokenValid(token, other)).isFalse();
        assertThat(jwtService.isTokenValid(token, disabled)).isFalse();
        assertThat(jwtService.isTokenValid("tampered.jwt.token", original)).isFalse();
    }

    @Test
    void constructor_rejectsBlankOrShortSecret() {
        assertThatThrownBy(() -> new JwtService(props("", 3600000L)))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new JwtService(props("c2hvcnQ=", 3600000L)))
                .isInstanceOf(IllegalStateException.class);
    }

    private AppProperties props(String secret, long expirationMs) {
        return new AppProperties(
                "INR",
                new AppProperties.Shipping(new BigDecimal("999.00"), new BigDecimal("49.00")),
                new AppProperties.Jwt(secret, expirationMs),
                new AppProperties.Cors(List.of("http://localhost:5173")),
                new AppProperties.Admin("", "", "")
        );
    }

    private CustomUserDetails userDetails(Long id, String email, Role role, boolean active) {
        User user = new User();
        ReflectionTestUtils.setField(user, "id", id);
        user.setFullName("Test User");
        user.setEmail(email);
        user.setPasswordHash("$2a$10$dummyhash");
        user.setRole(role);
        user.setActive(active);
        return new CustomUserDetails(user);
    }
}
