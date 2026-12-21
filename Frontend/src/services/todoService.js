import api from "../axiosSetup";

const todoService = {
  getTodos: () => api.get("/api/v1/todos/todo"),
  addTodo: (data) => api.post("/api/v1/todos/todo/add", data),
  updateTodo: (id, data) => api.put(`/api/v1/todos/todo/update/${id}`, data),
  deleteTodo: (id) => api.delete(`/api/v1/todos/todo/delete/${id}`),
};

export default todoService;
