import tseslint from "typescript-eslint";
import globals from "globals";

import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import next from "@next/eslint-plugin-next";
import prettier from "eslint-plugin-prettier";

export default [
    {
        ignores: [
            "**/node_modules/**",
            "**/.next/**",
            "**/out/**",
            "**/build/**",
            "**/dist/**",
            "**/.git/**",
            "**/coverage/**",
            "**/public/**",
            "**/*.config.js",
            "**/next-env.d.ts",
            "**/*.min.js",
            "**/openapi-generator/**",
        ],
    },
    ...tseslint.configs.recommended,
    {
        files: ["**/*.{ts,tsx,js,jsx}"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            parser: tseslint.parser,
            parserOptions: {
                // Without type-aware linting (fast and simple)
                project: false,
                ecmaFeatures: { jsx: true },
            },
            globals: {
                ...globals.browser,
                ...globals.node,
            },
        },
        settings: {
            react: { version: "detect" },
            "import/resolver": {
                typescript: {
                    project: "./tsconfig.json",
                },
                node: {
                    extensions: [".ts", ".tsx", ".js", ".jsx"],
                    paths: ["src"],
                },
                alias: {
                    map: [["@", "./src"]],
                    extensions: [".ts", ".tsx", ".js", ".jsx"],
                },
            },
        },
        plugins: {
            next,
            react,
            prettier,
            "react-hooks": reactHooks,
            "simple-import-sort": simpleImportSort,
            "@typescript-eslint": tseslint.plugin,
        },
        rules: {
            "prettier/prettier": ["error"],
            "simple-import-sort/imports": "error",
            "simple-import-sort/exports": "error",
            "no-await-in-loop": "warn",
            "no-underscore-dangle": "off",
            "no-duplicate-string": "off",
            "no-console": ["warn", { allow: ["warn", "error"] }],
            "class-methods-use-this": "warn",
            "no-nested-ternary": "off",
            "@typescript-eslint/no-unused-vars": "error",
            "@typescript-eslint/no-explicit-any": "off",
            "@typescript-eslint/no-shadow": ["off"],
            "react/destructuring-assignment": "warn",
            "react/require-default-props": "off",
            "react/react-in-jsx-scope": "off",
            "react/prop-types": "off",
            "react/function-component-definition": "off",
            "react/jsx-filename-extension": [1, { extensions: [".ts", ".tsx", ".js", ".jsx"] }],
            "react/jsx-props-no-spreading": "off",
            "react-hooks/exhaustive-deps": "off",
            "react-hooks/rules-of-hooks": "error",
            "next/no-img-element": "warn",
            "next/no-head-element": "warn",
            "next/no-html-link-for-pages": "warn",
            "next/no-sync-scripts": "warn",
        },
    },
];
