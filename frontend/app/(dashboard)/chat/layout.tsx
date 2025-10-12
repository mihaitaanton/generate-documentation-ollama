"use client"

import type React from "react"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // The SidebarProvider itself renders a div with "w-full flex"
  // So, its direct child (this div) should be able to expand.
  // We ensure this div is also a flex container and takes full width.
  return (
    <SidebarProvider defaultOpen={true}>
      <div className="flex h-[calc(100vh-4rem)] w-full">
        {" "}
        {/* Ensure this div takes full width */}
        {/* The children will be the content from app/chat/page.tsx (Sidebar and main chat area) */}
        {/* These children are flex items of this div */}
        {children}
      </div>
    </SidebarProvider>
  )
}
