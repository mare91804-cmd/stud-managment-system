package com.sms.usercourses.config;

import com.sms.usercourses.model.AppUser;
import com.sms.usercourses.model.Course;
import com.sms.usercourses.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DataSeeder {

    @Bean
    CommandLineRunner seedUsersAndCourses(UserRepository userRepository) {
        return args -> {
            if (userRepository.count() > 0) return;

            AppUser abebe = new AppUser("Abebe Kebede", "abebe.kebede@sms.edu");
            abebe.addCourse(new Course("SE301", "Data Structures & Algorithms", 4, "Prof. Michael Smith"));
            abebe.addCourse(new Course("SE302", "Web Application Engineering", 4, "Dr. Selamawit Bekele"));
            abebe.addCourse(new Course("SE303", "Database Systems Management", 3, "Dr. Hana Tesfaye"));

            AppUser sara = new AppUser("Sara Yohannes", "sara.yohannes@sms.edu");
            sara.addCourse(new Course("SE302", "Web Application Engineering", 4, "Dr. Selamawit Bekele"));
            sara.addCourse(new Course("CS301", "Artificial Intelligence & ML", 4, "Dr. Abebe Worku"));

            AppUser bereket = new AppUser("Bereket Haile", "bereket.haile@sms.edu");
            bereket.addCourse(new Course("CS302", "Operating Systems Concepts", 3, "Dr. Abebe Worku"));
            bereket.addCourse(new Course("IT201", "Computer Network Security", 3, "Ato Dawit Tadesse"));

            AppUser hiwot = new AppUser("Hiwot Melaku", "hiwot.melaku@sms.edu");
            hiwot.addCourse(new Course("IS201", "Enterprise Resource Planning", 3, "Dr. Hana Tesfaye"));

            userRepository.save(abebe);
            userRepository.save(sara);
            userRepository.save(bereket);
            userRepository.save(hiwot);
        };
    }
}
