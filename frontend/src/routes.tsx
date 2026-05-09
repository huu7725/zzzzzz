import React from "react";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";

export interface RouteConfig {
    path: string;
    component: React.ComponentType;
    label?: string;
}

export const publicRoutes: RouteConfig[] = [
    {
        path: "/login",
        component: LoginPage,
        label: "Đăng nhập",
    },
    {
        path: "/register",
        component: RegisterPage,
        label: "Đăng ký",
    },
];
