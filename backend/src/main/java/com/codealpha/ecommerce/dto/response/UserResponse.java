package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.Role;

/**
 * Public user profile representation returned in auth responses.
 */
public record UserResponse(
        Long id,
        String fullName,
        String email,
        Role role
) {
}
