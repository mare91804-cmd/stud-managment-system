package com.sms.usercourses.controller;

import com.sms.usercourses.dto.CourseDto;
import com.sms.usercourses.dto.UserCoursesDto;
import com.sms.usercourses.dto.UserDto;
import com.sms.usercourses.model.AppUser;
import com.sms.usercourses.model.Course;
import com.sms.usercourses.repository.CourseRepository;
import com.sms.usercourses.repository.UserRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserRepository userRepository;
    private final CourseRepository courseRepository;

    public UserController(UserRepository userRepository, CourseRepository courseRepository) {
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<UserDto> getAllUsers() {
        return userRepository.findAll().stream()
                .map(u -> new UserDto(u.getId(), u.getName(), u.getEmail(), u.getCourses().size()))
                .toList();
    }

    @PostMapping
    public ResponseEntity<UserDto> createUser(@Valid @RequestBody AppUser payload) {
        if (userRepository.findByEmailIgnoreCase(payload.getEmail().trim()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email already exists");
        }
        AppUser saved = userRepository.save(new AppUser(payload.getName().trim(), payload.getEmail().trim().toLowerCase()));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new UserDto(saved.getId(), saved.getName(), saved.getEmail(), 0));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id) {
        if (!userRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
        userRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    /**
     * Triggered when "View" is clicked for a user row: returns user details + their courses.
     */
    @GetMapping("/{id}/courses")
    @Transactional(readOnly = true)
    public UserCoursesDto getUserCourses(@PathVariable Long id) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        List<CourseDto> courses = courseRepository.findByUserIdOrderByCodeAsc(id).stream()
                .map(c -> new CourseDto(c.getId(), c.getCode(), c.getTitle(), c.getCredits(), c.getInstructor()))
                .toList();

        return new UserCoursesDto(user.getId(), user.getName(), user.getEmail(), courses);
    }

    @PostMapping("/{id}/courses")
    @Transactional
    public ResponseEntity<CourseDto> addCourseToUser(@PathVariable Long id, @Valid @RequestBody Course payload) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Course course = new Course(
                payload.getCode().trim().toUpperCase(),
                payload.getTitle().trim(),
                payload.getCredits(),
                payload.getInstructor() != null ? payload.getInstructor().trim() : "TBA"
        );
        user.addCourse(course);
        Course saved = courseRepository.save(course);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new CourseDto(saved.getId(), saved.getCode(), saved.getTitle(), saved.getCredits(), saved.getInstructor()));
    }

    @DeleteMapping("/{userId}/courses/{courseId}")
    @Transactional
    public ResponseEntity<Void> removeCourseFromUser(@PathVariable Long userId, @PathVariable Long courseId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found"));

        if (!course.getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Course does not belong to this user");
        }
        courseRepository.delete(course);
        return ResponseEntity.noContent().build();
    }
}
