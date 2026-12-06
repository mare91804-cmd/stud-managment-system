package com.sms.usercourses;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void listsUsersAndReturnsCoursesForUserOnView() throws Exception {
        mockMvc.perform(get("/api/users"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(4))))
                .andExpect(jsonPath("$[0].id", notNullValue()))
                .andExpect(jsonPath("$[0].name", not(emptyString())))
                .andExpect(jsonPath("$[0].email", not(emptyString())));

        mockMvc.perform(get("/api/users/1/courses"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(1)))
                .andExpect(jsonPath("$.name", is("Abebe Kebede")))
                .andExpect(jsonPath("$.courses", hasSize(3)))
                .andExpect(jsonPath("$.courses[0].code", is("SE301")));
    }

    @Test
    void createsUserAndAssignsCourse() throws Exception {
        mockMvc.perform(post("/api/users")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Daniel Girma\",\"email\":\"daniel.girma@sms.edu\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name", is("Daniel Girma")))
                .andExpect(jsonPath("$.email", is("daniel.girma@sms.edu")));
    }
}
