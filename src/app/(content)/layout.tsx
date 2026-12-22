"use server";

import { Navbar } from "@/components/application/navbar/Navbar";


export default async function ContentLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    
    return (
        <Navbar >
            {children}
        </Navbar>
    );
}