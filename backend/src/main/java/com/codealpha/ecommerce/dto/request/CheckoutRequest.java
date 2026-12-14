package com.codealpha.ecommerce.dto.request;

import com.codealpha.ecommerce.entity.PaymentMethod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Checkout payload accepting either a saved addressId or an inline shipping address.
 */
public record CheckoutRequest(
        Long addressId,

        @Valid
        AddressRequest shippingAddress,

        boolean saveAddress,

        @NotNull(message = "paymentMethod is required")
        PaymentMethod paymentMethod,

        @Size(max = 1000, message = "Notes must not exceed 1000 characters")
        String notes
) {
}
