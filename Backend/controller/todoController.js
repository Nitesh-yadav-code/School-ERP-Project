import mongoose from "mongoose";
import Todo from "../models/Todo.js";

export const getTodo = async (req, res) => {
  try {
    const userId = req.user.id;
    const allTodos = await Todo.find({ userId });

    return res.status(200).json({
      message: "All todos are fetched successfully",
      data: allTodos,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Internal server Error" });
  }
};

export const updatedTodoupdateTodo = async (req, res) => {
  try {
    const todoId = req.params.id;
    if (!mongoose.isValidObjectId(todoId)) {
      return res.status(400).json({ message: "Invalid todo id" });
    }

    const updates = {};
    if (req.body?.title !== undefined) updates.title = req.body.title;
    if (req.body?.description !== undefined) updates.description = req.body.description;
    if (req.body?.isCompleted !== undefined) updates.isCompleted = Boolean(req.body.isCompleted);

    const updatedTodo = await Todo.findOneAndUpdate(
      { _id: todoId, userId: req.user.id },
      { $set: updates },
      { new: true }
    );

    if (!updatedTodo) {
      return res.status(404).json({
        message: "Todo Not Found",
      });
    }
    return res.status(200).json({
      message: "Updated Successfully",
      data: updatedTodo,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Internal server Error" });
  }
};

export const deleteTodo = async (req, res) => {
  try {
    const todoId = req.params.id;
    if (!mongoose.isValidObjectId(todoId)) {
      return res.status(400).json({ message: "Invalid todo id" });
    }

    const deletedTodo = await Todo.findOneAndDelete({ _id: todoId, userId: req.user.id });
    if (!deletedTodo) {
      return res.status(404).json({
        message: "Todo Not Found",
      });
    }

    return res.status(200).json({
      message: "Todo deleted successfully",
      deleteTodo: deletedTodo,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Internal server Error" });
  }
};

export const addTodo = async (req, res) => {
  try {
    const { title, description } = req.body;
    const userId = req.user.id;

    const todoData = await Todo.create({
      title,
      description,
      userId,
    });

    return res.status(201).json({
      message: "Todo added Successfully",
      todoData,
    });
  } catch (error) {
    console.error("Add todo error:", error.message);
    return res.status(500).json({ message: "Server error" });
  }
};