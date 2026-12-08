import { Router } from "express";
import requireAuth from "../middleware/auth.middleware.js";
import * as questionController from "../controllers/questions.controller.js";
import validateRequest, { ValidationSource } from "../helper/validator.js";
import {
  gradeScoreSchema,
  questionQuerySchema,
  subjectOnlyQuerySchema,
} from "../models/subject.model.js";

const questionRoutes: Router = Router();

questionRoutes.route("/subjects").get(questionController.getSubjectLists);

questionRoutes
  .route("")
  .get(
    requireAuth,
    validateRequest(questionQuerySchema, ValidationSource.QUERY),
    questionController.getQuestionsBySubject,
  );

questionRoutes
  .route("/topics")
  .get(
    validateRequest(subjectOnlyQuerySchema, ValidationSource.QUERY),
    questionController.getTopicsBySubject,
  );

questionRoutes
  .route("/years")
  .get(
    validateRequest(subjectOnlyQuerySchema, ValidationSource.QUERY),
    questionController.getYearsBySubject,
  );

questionRoutes
  .route("/grade")
  .post(
    requireAuth,
    validateRequest(gradeScoreSchema, ValidationSource.BODY),
    questionController.gradeScore,
  );

export default questionRoutes;
