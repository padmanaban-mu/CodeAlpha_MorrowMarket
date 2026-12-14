package com.codealpha.ecommerce.dto.response;

/**
 * Authentication response containing signed JWT access token and user summary.
 */
public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresInMs,
        UserResponse user
) {
}
