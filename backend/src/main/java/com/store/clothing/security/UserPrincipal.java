package com.store.clothing.security;

import com.store.clothing.domain.enums.Role;

import java.security.Principal;
import java.util.UUID;

public record UserPrincipal(
        UUID id,
        String email,
        String fullName,
        Role role
) implements Principal {
    @Override
    public String getName() {
        return email;
    }
}
