//express
const express = require("express");
const route = express.Router();

const checkAccessWithSecretKey = require("../../checkAccess");

//controller
const PostOrVideoCommentController = require("../../controllers/client/postOrvideoComment.controller");

//create comment of particular post or video
route.post("/commentOfPostOrVideo", checkAccessWithSecretKey(), PostOrVideoCommentController.commentOfPostOrVideo);

//react to comment
route.post("/reactToComment", checkAccessWithSecretKey(), PostOrVideoCommentController.reactToComment);

//delete comment
route.delete("/deleteComment", checkAccessWithSecretKey(), PostOrVideoCommentController.deleteComment);

//get all comments for particular video or post
route.get("/getpostOrvideoComments", checkAccessWithSecretKey(), PostOrVideoCommentController.getpostOrvideoComments);

//get users who reacted to a comment
route.get("/getCommentReactors", checkAccessWithSecretKey(), PostOrVideoCommentController.getCommentReactors);

module.exports = route;
