package com.sms.usercourses.repository;

import com.sms.usercourses.model.Course;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CourseRepository extends JpaRepository<Course, Long> {
    List<Course> findByUserIdOrderByCodeAsc(Long userId);
}
