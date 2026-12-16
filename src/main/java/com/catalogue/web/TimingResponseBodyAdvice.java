package com.catalogue.web;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

import java.util.Locale;

@RestControllerAdvice
public class TimingResponseBodyAdvice implements ResponseBodyAdvice<Object> {

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(
            Object body,
            MethodParameter returnType,
            MediaType selectedContentType,
            Class<? extends HttpMessageConverter<?>> selectedConverterType,
            ServerHttpRequest request,
            ServerHttpResponse response
    ) {
        if (request instanceof ServletServerHttpRequest servletRequest) {
            HttpServletRequest rawRequest = servletRequest.getServletRequest();
            Object startAttr = rawRequest.getAttribute(TimingContextFilter.START_NANOS_ATTRIBUTE);
            if (startAttr instanceof Long startNanos) {
                long elapsedNanos = Math.max(0L, System.nanoTime() - startNanos);
                double elapsedMs = elapsedNanos / 1_000_000.0;
                response.getHeaders().set("X-Execution-Time-Ns", Long.toString(elapsedNanos));
                response.getHeaders().set("X-Execution-Time-Ms", String.format(Locale.ROOT, "%.3f", elapsedMs));
            }
        }
        return body;
    }
}
