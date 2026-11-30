package com.store.clothing.dto.request;

import jakarta.validation.constraints.Size;

public record ApprovalDecisionRequest(
        @Size(max = 1000)
        String note
) {
}
