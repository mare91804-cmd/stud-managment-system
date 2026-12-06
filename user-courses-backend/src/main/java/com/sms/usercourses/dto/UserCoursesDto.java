package com.sms.usercourses.dto;

import java.util.List;

public record UserCoursesDto(Long id, String name, String email, List<CourseDto> courses) {}
