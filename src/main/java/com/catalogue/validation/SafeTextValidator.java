package com.catalogue.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class SafeTextValidator implements ConstraintValidator<SafeText, String> {

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
        if (value == null) {
            return true;
        }
        return !containsUnsafeCharacters(value);
    }

    public static boolean containsUnsafeCharacters(String value) {
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            if (ch == '\r' || ch == '\n' || ch == '<' || ch == '>' || ch < 0x20 || ch == 0x7F || Character.isISOControl(ch)) {
                return true;
            }
        }
        return false;
    }
}
