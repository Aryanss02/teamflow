import axios from "axios";

const api = axios.create({
  baseURL: "http://teamflow-alb-1275832466.ap-southeast-2.elb.amazonaws.com/api",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;

