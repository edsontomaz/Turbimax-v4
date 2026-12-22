"use client";

import { Button } from "@weg-react-ui/buttons";
import { BookTextIcon } from "@weg-react-ui/icons";
import { Flex } from "@weg-react-ui/layout";
import { Highlight, Link, List, Text, Title } from "@weg-react-ui/typography";
import { useRouter } from "next/navigation";

import { PageLayout } from "@/components/application/PageLayout";

export const Home = () => {
    const router = useRouter();

    return (
        <PageLayout
            title="Next.js v16 Boilerplate with WEG Design System"
            subtitle={
                <>
                    This repository is an <strong>opinionated boilerplate</strong> for building applications on top of
                    <strong> Next.js v16</strong> integrated with the
                    <strong> WEG Design System</strong>. It is intended to be a standardized starting point for new
                    front-end projects.
                </>
            }
            actions={
                <Button
                    variant="solid"
                    icon={BookTextIcon}
                    onClick={() => window.open("https://design-system.weg.net", "_blank")}
                >
                    Open WEG Design System Storybook
                </Button>
            }
        >
            <Flex as="main" direction="column" gap="large">
                <Flex direction="column" gap="small">
                    <Title size="xl">Application guide (start here)</Title>
                    <Text size="sm">
                        Use this boilerplate as a practical reference for the most common application flows: forms,
                        dynamic form manipulation, paginated data tables, server data fetching and lookup-based
                        selection fields.
                    </Text>
                    <List className="space-y-2">
                        <List.Item>
                            <Text size="sm">
                                <strong>Simple form and submitted values</strong>: see{" "}
                                <Highlight
                                    onClick={() => router.push("/simple-form")}
                                    className="underline cursor-pointer"
                                >
                                    <strong>src/components/pages/simple-form/SimpleForm.tsx</strong>
                                </Highlight>
                                . It demonstrates how to create a typed form with{" "}
                                <Highlight>
                                    <strong>useForm</strong>
                                </Highlight>
                                , validation schema, default values, submit/reset handlers, and how to display the
                                submitted payload. The form values are <strong>code</strong>,{" "}
                                <strong>description</strong>, <strong>category</strong>, <strong>unit</strong>, and{" "}
                                <strong>weight</strong>.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>Complex form usage and manipulation</strong>: see{" "}
                                <Highlight
                                    onClick={() => router.push("/products/create")}
                                    className="underline cursor-pointer"
                                >
                                    <strong>src/components/pages/products/Create.tsx</strong>
                                </Highlight>{" "}
                                and{" "}
                                <Highlight
                                    onClick={() => router.push("/products/1/edit")}
                                    className="underline cursor-pointer"
                                >
                                    <strong>src/components/pages/products/Edit.tsx</strong>
                                </Highlight>
                                . These pages show a complete real-world form with grouped sections, nested values
                                (example: <strong>dimensions.width</strong>), dynamic arrays (<strong>reviews</strong>{" "}
                                via <strong>useFieldArray</strong>), custom fields for tags, and controlled reset/cancel
                                flows with confirmation dialogs.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>Data table with pagination and fetch</strong>: see{" "}
                                <Highlight onClick={() => router.push("/todos")} className="underline cursor-pointer">
                                    <strong>src/components/pages/todos/List.tsx</strong>
                                </Highlight>{" "}
                                and{" "}
                                <Highlight
                                    onClick={() => router.push("/products")}
                                    className="underline cursor-pointer"
                                >
                                    <strong>src/components/pages/products/List.tsx</strong>
                                </Highlight>
                                . Both examples implement <strong>DataTable</strong> with server-side fetch callbacks,
                                pagination mapping (<strong>page + limit -&gt; skip</strong>), global filtering/search,
                                row actions (details/edit/delete), and error handling.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>Lookup component (important pattern)</strong>: see{" "}
                                <Highlight
                                    onClick={() => router.push("/todos/create")}
                                    className="underline cursor-pointer"
                                >
                                    <strong>src/components/pages/todos/Create.tsx</strong>
                                </Highlight>{" "}
                                and{" "}
                                <Highlight
                                    onClick={() => router.push("/todos/1/edit")}
                                    className="underline cursor-pointer"
                                >
                                    <strong>src/components/pages/todos/Edit.tsx</strong>
                                </Highlight>
                                . This is the recommended approach when users need to search and select related entities
                                (like selecting a user for a todo): open a modal lookup, fetch paged results, select a
                                row, and map the selected object/value back into the form state.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>Recommended implementation order for new screens</strong>: start with schema +
                                default values, build fields and submit/reset actions, add lookup fields for relations,
                                then finish with list pages using <strong>DataTable</strong> and CRUD actions.
                            </Text>
                        </List.Item>
                    </List>
                </Flex>

                <Flex direction="column" gap="small">
                    <Title size="xl">Folder structure and responsibilities</Title>
                    <Text size="sm">The project is organized into clearly defined layers:</Text>
                    <List className="space-y-2">
                        <List.Item>
                            <Text size="sm">
                                <strong>app/</strong> — dedicated to defining <strong>routes</strong>, layouts and pages
                                using the Next.js <strong>App Router</strong>. Avoid placing business rules or domain
                                logic here; this layer should focus on routing, page composition and wiring UI to the
                                underlying services.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>components/</strong> — contains <strong>client-side React components</strong>.
                                This is where UI components live (including components built on top of the WEG Design
                                System), usually organized by domain or feature. Components here should be as
                                presentational as possible and reusable across pages.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>service/</strong> — groups all logic that runs on the
                                <strong> server side</strong>, such as calls to internal or external APIs,
                                domain/business rules that must not execute in the browser, integrations, data fetching
                                and persistence orchestration. Use this layer to encapsulate side effects and data
                                access behind clear interfaces.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>types/</strong> — holds <strong>TypeScript type definitions</strong> such as
                                interfaces, type aliases, enums, API contracts and domain models. Centralizing types in
                                this directory helps keep the domain model explicit and consistent across the entire
                                codebase.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>Other directories</strong> — the project may include additional folders (for
                                instance helpers, constants, mocks, etc.). The same design principle applies: separate
                                responsibilities clearly between client-side UI, server-side logic and shared type
                                definitions.
                            </Text>
                        </List.Item>
                    </List>
                </Flex>

                <Flex direction="column" gap="small">
                    <Title size="xl">Next.js v16 and caching strategy</Title>
                    <Text size="sm">
                        This boilerplate targets <strong>Next.js v16</strong> and uses the App Router, enabling modern
                        capabilities such as <strong>React Server Components</strong>, route-level data fetching and
                        flexible caching strategies.
                    </Text>
                    <Text size="sm">
                        Among these capabilities there is support for <strong>use cache</strong>, which can be used to
                        cache server-side data fetching and reduce response times for repeated calls. When implementing
                        services in the <strong>service/</strong> folder, evaluate whether caching is appropriate for
                        each use case (for instance, read-heavy endpoints, configuration data or infrequently changing
                        resources).
                    </Text>
                </Flex>

                <Flex direction="column" gap="small">
                    <Title size="xl">WEG Design System integration</Title>
                    <Text size="sm">
                        This boilerplate is built on top of <strong>Next.js v16</strong> and integrates the{" "}
                        <strong>WEG Design System</strong> for building consistent, accessible and responsive user
                        interfaces.
                    </Text>
                    <List className="space-y-2">
                        <List.Item>
                            <Text size="sm">
                                Components are provided through packages such as `@weg-react-ui/core`,
                                `@weg-react-ui/layout`, `@weg-react-ui/typography`, `@weg-react-ui/buttons`,
                                `@weg-react-ui/inputs`, among others.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                Global defaults (color, size, radius, etc.) are configured via
                                `GlobalConfigurationProvider` in `src/app/layout.tsx`.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                You can explore the full catalogue of available components in the Storybook:{" "}
                                <Link href="https://design-system.weg.net" target="_blank">
                                    https://design-system.weg.net
                                </Link>
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                When creating new UI, prefer WEG Design System components over custom raw HTML to keep
                                visual and behavioral consistency across applications.
                            </Text>
                        </List.Item>
                    </List>

                    <Text size="sm">
                        Whenever you need new UI components, refer to the official Storybook to discover the full
                        catalogue of components and then add the corresponding packages to this project as needed.
                    </Text>
                </Flex>

                <Flex direction="column" gap="small">
                    <Title size="xl">Styling with Tailwind CSS v4</Title>
                    <Text size="sm">
                        This project is configured with <strong>Tailwind CSS v4</strong>, allowing you to use utility
                        classes directly in your React components through the <Highlight>className</Highlight> prop.
                    </Text>
                    <Text size="sm">
                        You can freely combine Tailwind classes (spacing, colors, layout, typography, etc.) with WEG
                        Design System components. <strong>Example:</strong>
                    </Text>
                    <pre className="bg-neutral/10 rounded-md p-2">
                        <code>
                            {`<Flex className="w-full h-full bg-background" direction="column" gap="medium" padded>
    <Title size="xl">Sample title</Title>
</Flex>`}
                        </code>
                    </pre>
                </Flex>
                <Flex direction="column" gap="small">
                    <Title size="xl">Environment variables</Title>

                    <Text size="sm">
                        Environment variables are declared in{" "}
                        <Highlight>
                            <strong>.env</strong>
                        </Highlight>{" "}
                        files (for example{" "}
                        <Highlight>
                            <strong>.env.development</strong>
                        </Highlight>
                        ) and consumed in a <strong>typed</strong> and server-safe way through the helper in{" "}
                        <Highlight>
                            <strong>src/service/environments.ts</strong>
                        </Highlight>
                        .
                    </Text>

                    <Text size="sm">
                        To read environment variables, use the{" "}
                        <Highlight>
                            <strong>getEnvironments</strong>
                        </Highlight>{" "}
                        function:
                    </Text>

                    <pre className="bg-neutral/10 rounded-md p-2">
                        <code>
                            {`import { getEnvironments } from "@/service/environments";

export async function exampleServerUsage() {
    const env = await getEnvironments();

    console.log(env.CUSTOM_ENV_VALUE);
}`}
                        </code>
                    </pre>

                    <Text size="sm">
                        This function is marked with{" "}
                        <Highlight>
                            <strong>"use server"</strong>
                        </Highlight>
                        , which means it always executes on the <strong>server</strong>. You can use it in both
                        server-side and client-side flows:
                    </Text>

                    <List>
                        <List.Item>
                            <Text size="sm">
                                <strong>Server side</strong>: call it directly from server components, server actions or
                                service functions.
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>Client side</strong>: call it on the server and pass the returned values as
                                props or via context to your client components.
                            </Text>
                        </List.Item>
                    </List>

                    <Text size="sm">
                        When adding a new environment variable, you must update <strong>two places</strong> in addition
                        to the{" "}
                        <Highlight>
                            <strong>.env</strong>
                        </Highlight>{" "}
                        file:
                    </Text>

                    <List>
                        <List.Item>
                            <Text size="sm">
                                <Highlight>
                                    <strong>src/service/environments.ts</strong>
                                </Highlight>{" "}
                                — Add the variable to the object returned by{" "}
                                <Highlight>
                                    <strong>getEnvironments</strong>
                                </Highlight>
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <Highlight>
                                    <strong>src/types/environments.d.ts</strong>
                                </Highlight>{" "}
                                — Add the variable to the <strong>ProcessEnv</strong> interface
                            </Text>
                        </List.Item>
                    </List>

                    <Text size="sm">
                        This ensures that all environment variables are both <strong>properly typed</strong> and{" "}
                        <strong>centralized</strong> in a single access layer.
                    </Text>
                </Flex>
                <Flex direction="column" gap="small">
                    <Title size="xl">User session</Title>

                    <Text size="sm">
                        User authentication and session management are handled by <strong>NextAuth</strong> with{" "}
                        <strong>Keycloak</strong> as the identity provider.
                    </Text>

                    <Text size="sm">
                        To access the current authenticated user data from the server, use the{" "}
                        <Highlight>
                            <strong>getUserData</strong>
                        </Highlight>{" "}
                        helper located in{" "}
                        <Highlight>
                            <strong>src/service/session.ts</strong>
                        </Highlight>
                        .
                    </Text>

                    <Text size="sm">
                        This function is marked with <strong>"use server"</strong> and returns the{" "}
                        <strong>session.user</strong> object.
                    </Text>

                    <List>
                        <List.Item>
                            <Text size="sm">
                                <strong>Basic identity</strong>: id, name, email, photo
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>Organizational information</strong>: organizational_unit_info
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>Authorization data</strong>: roles (Keycloak roles)
                            </Text>
                        </List.Item>
                    </List>

                    <Text size="sm">
                        <strong>Security warning:</strong> Tokens such as{" "}
                        <Highlight>
                            <strong>access_token</strong>
                        </Highlight>{" "}
                        and{" "}
                        <Highlight>
                            <strong>refresh_token</strong>
                        </Highlight>{" "}
                        must never be exposed to the client. Always keep them restricted to server-side usage.
                    </Text>
                </Flex>

                <Flex direction="column" gap="small">
                    <Title size="xl">Calling external APIs</Title>

                    <Text size="sm">
                        When calling external services, you may use the API_URL environment variable, and reuse the{" "}
                        <Highlight>
                            <strong>getDefaultHeaders</strong>
                        </Highlight>{" "}
                        helper from{" "}
                        <Highlight>
                            <strong>src/service/rest.ts</strong>
                        </Highlight>
                        .
                    </Text>

                    <Text size="sm">
                        This helper is marked with <strong>"use server"</strong> and must only be used in server-side
                        contexts such as services, server components or server actions.
                    </Text>

                    <List>
                        <List.Item>
                            <Text size="sm">
                                Automatically attaches the <strong>Authorization Bearer token</strong>
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                Retrieves the current <strong>access_token</strong>
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">Allows merging custom headers when necessary</Text>
                        </List.Item>
                    </List>

                    <Text size="sm">
                        This approach centralizes authentication logic and avoids duplication across API calls.
                    </Text>
                </Flex>

                <Flex direction="column" gap="small">
                    <Title size="xl">Build and bundle analysis</Title>

                    <Text size="sm">
                        The production build is generated using the standard{" "}
                        <Highlight>
                            <strong>npm run build</strong>
                        </Highlight>{" "}
                        command.
                    </Text>

                    <List>
                        <List.Item>
                            <Text size="sm">
                                <strong>npm run build</strong>: creates an optimized production build
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>npm run build:analyze</strong>: enables bundle analyzer for inspection
                            </Text>
                        </List.Item>
                    </List>

                    <Text size="sm">
                        Regular bundle analysis is recommended to understand dependency impact and optimize application
                        performance.
                    </Text>
                </Flex>

                <Flex direction="column" gap="small">
                    <Title size="xl">Linting and formatting</Title>

                    <Text size="sm">
                        The project uses <strong>ESLint</strong> and <strong>Prettier</strong> to ensure consistent code
                        quality and formatting.
                    </Text>

                    <List>
                        <List.Item>
                            <Text size="sm">
                                <strong>npm run lint</strong>: runs lint checks
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>npm run lint:fix</strong>: automatically fixes issues
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>npm run format</strong>: formats project files
                            </Text>
                        </List.Item>
                        <List.Item>
                            <Text size="sm">
                                <strong>npm run format:check</strong>: validates formatting
                            </Text>
                        </List.Item>
                    </List>
                </Flex>

                <Flex direction="column" gap="small">
                    <Title size="xl">Learn more</Title>

                    <Text size="sm">To learn more about Next.js, check the official documentation:</Text>

                    <Text size="sm">
                        <Highlight>
                            <strong>https://nextjs.org/docs</strong>
                        </Highlight>
                    </Text>
                </Flex>
            </Flex>
        </PageLayout>
    );
};
