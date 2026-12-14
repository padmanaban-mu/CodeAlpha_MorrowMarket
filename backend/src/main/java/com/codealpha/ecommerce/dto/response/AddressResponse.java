package com.codealpha.ecommerce.dto.response;

import com.codealpha.ecommerce.entity.Address;

/**
 * Saved customer shipping address response.
 */
public record AddressResponse(
        Long id,
        String recipientName,
        String phone,
        String streetLine1,
        String streetLine2,
        String city,
        String state,
        String postalCode,
        String country,
        boolean isDefault
) {
    public static AddressResponse from(Address address) {
        return new AddressResponse(
                address.getId(),
                address.getRecipientName(),
                address.getPhone(),
                address.getStreetLine1(),
                address.getStreetLine2(),
                address.getCity(),
                address.getState(),
                address.getPostalCode(),
                address.getCountry(),
                address.isDefault()
        );
    }
}
