package com.codealpha.ecommerce.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request payload for creating, updating, or providing a shipping address at checkout.
 */
public record AddressRequest(
        @NotBlank(message = "Recipient name is required")
        @Size(min = 2, max = 120, message = "Recipient name must be between 2 and 120 characters")
        String recipientName,

        @NotBlank(message = "Phone number is required")
        @Size(min = 7, max = 30, message = "Phone number must be between 7 and 30 characters")
        String phone,

        @NotBlank(message = "Street address line 1 is required")
        @Size(max = 255, message = "Street line 1 must not exceed 255 characters")
        String streetLine1,

        @Size(max = 255, message = "Street line 2 must not exceed 255 characters")
        String streetLine2,

        @NotBlank(message = "City is required")
        @Size(max = 100, message = "City must not exceed 100 characters")
        String city,

        @NotBlank(message = "State is required")
        @Size(max = 100, message = "State must not exceed 100 characters")
        String state,

        @NotBlank(message = "Postal code is required")
        @Size(min = 4, max = 20, message = "Postal code must be between 4 and 20 characters")
        String postalCode,

        @NotBlank(message = "Country is required")
        @Size(max = 100, message = "Country must not exceed 100 characters")
        String country,

        boolean isDefault
) {
}
