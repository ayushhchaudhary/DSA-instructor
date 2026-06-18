import React, { useState, useRef, useEffect } from "react";
import { GoogleGenAI } from "@google/genai";

type Message = {
  id: string;
  role: "user" | "ai";
  text: string;
};

// Helper function to handle bold, italic, and inline code
const formatInlineText = (text: string) => {
  const inlineRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const parts = text.split(inlineRegex);

  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-neutral-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="bg-[#171717] px-1.5 py-0.5 rounded-md text-sm font-mono text-blue-300 border border-neutral-800">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={i} className="italic text-neutral-400">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={i}>{part}</span>;
  });
};

// Upgraded parser that handles line breaks, headers, and code blocks
const parseMarkdown = (text: string) => {
  const blockRegex = /(```[\s\S]*?```)/g;
  const parts = text.split(blockRegex);

  return parts.map((part, index) => {
    // Render Code Blocks
    if (part.startsWith("```") && part.endsWith("```")) {
      const codeLines = part.slice(3, -3).split("\n");
      if (codeLines[0] && !codeLines[0].includes(" ")) {
        codeLines.shift(); // Remove language tag
      }
      const cleanCode = codeLines.join("\n").trim();

      return (
        <pre
          key={`block-${index}`}
          className="bg-[#111111] p-4 rounded-xl overflow-x-auto my-6 text-[13px] font-mono text-neutral-300 border border-neutral-800 text-left w-full">
          <code>{cleanCode}</code>
        </pre>
      );
    }

    // For standard text, split by actual line breaks
    const lines = part.split("\n");

    return (
      <div key={`text-block-${index}`} className="space-y-3 text-left w-full">
        {lines.map((line, lineIndex) => {
          if (!line.trim()) return null;

          // Handle Markdown Headings
          const headerMatch = line.match(/^(#{1,6})\s+(.*)/);
          if (headerMatch) {
            const level = headerMatch[1].length;
            const content = formatInlineText(headerMatch[2]);

            if (level === 1)
              return (
                <h1
                  key={lineIndex}
                  className="text-2xl font-bold text-neutral-100 mt-6 mb-3">
                  {content}
                </h1>
              );
            if (level === 2)
              return (
                <h2
                  key={lineIndex}
                  className="text-xl font-semibold text-neutral-100 mt-5 mb-3">
                  {content}
                </h2>
              );
            if (level === 3)
              return (
                <h3
                  key={lineIndex}
                  className="text-lg font-medium text-neutral-100 mt-4 mb-2">
                  {content}
                </h3>
              );
            return (
              <h4
                key={lineIndex}
                className="text-base font-medium text-neutral-100 mt-3 mb-2">
                {content}
              </h4>
            );
          }

          // Handle list items visually
          const isListItem =
            line.trim().startsWith("- ") || line.trim().startsWith("* ");

          return (
            <p
              key={lineIndex}
              className={`text-neutral-300 leading-relaxed text-[15px] ${isListItem ? "pl-4" : ""}`}>
              {formatInlineText(line)}
            </p>
          );
        })}
      </div>
    );
  });
};

export default function DSAInstructorApp() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const aiRef = useRef<GoogleGenAI | null>(null);

  if (!aiRef.current && import.meta.env.VITE_GOOGLE_API_KEY) {
    aiRef.current = new GoogleGenAI({
      apiKey: import.meta.env.VITE_GOOGLE_API_KEY,
    });
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input.trim()) return;

    if (!aiRef.current) {
      alert(
        "API key not configured. Please set VITE_GOOGLE_API_KEY in your .env file.",
      );
      return;
    }

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      text: input,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await aiRef.current.models.generateContent({
        model: `gemini-2.5-flash`,
        contents: userMsg.text,
        config: {
          systemInstruction: `You are a DSA instructor, you will only reply to the problem related to Data Structures and Algorithms. 
          If the question is not related to DSA, you will reply in a very rude tone and keep replies unique and rude.
          If the question is related to DSA, you will reply in a very polite tone and explain the concept in a very simple way.`,
        },
      });

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "ai",
        text: response.text || "No response received.",
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (error) {
      console.error("Error generating content:", error);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: "ai",
          text: "Error: Could not reach the model. Check your network or API key.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // strict h-screen and hidden overflow to prevent double scrolling
    <div className="flex flex-col h-screen w-full bg-[#0a0a0a] text-neutral-200 font-sans selection:bg-blue-500/30 overflow-hidden">
      {/* Header - Fixed Height */}
      <header className="flex-none px-6 py-4 flex items-center justify-between bg-[#0a0a0a] border-b border-neutral-900 z-10">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-medium tracking-wide text-neutral-100">
            DSA Instructor
          </h1>
          <span className="px-2 py-0.5 rounded-full bg-neutral-900 text-neutral-400 text-[10px] font-mono tracking-wider border border-neutral-800">
            FLASH 2.5
          </span>
        </div>
      </header>

      {/* Main Chat Area - Flexible Height, Internally Scrolling */}
      <main className="flex-1 overflow-y-auto w-full scrollbar-none px-4">
        <div className="max-w-3xl mx-auto py-8">
          {messages.length === 0 ? (
            <div className="h-[50vh] flex flex-col items-center justify-center text-center space-y-4 opacity-50 select-none">
              <span className="text-4xl">👨‍💻</span>
              <div>
                <p className="text-neutral-300 font-medium">
                  What do you want to learn today?
                </p>
                <p className="text-sm text-neutral-500 mt-1">
                  Arrays, Trees, Graphs, or Dynamic Programming
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-8 w-full flex flex-col">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  // Explicit flex alignment based on role
                  className={`flex w-full animate-fade-in ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  {msg.role === "user" ? (
                    // User Message - Pushed to the right
                    <div className="max-w-[80%] md:max-w-[70%] bg-[#1c1c1c] text-neutral-100 px-5 py-3.5 rounded-3xl rounded-br-sm text-[15px] text-left">
                      {msg.text}
                    </div>
                  ) : (
                    // AI Message - Pushed to the left
                    <div className="w-full text-neutral-300 text-[15px] text-left flex flex-col">
                      {parseMarkdown(msg.text)}
                    </div>
                  )}
                </div>
              ))}

              {/* Loading State */}
              {isLoading && (
                <div className="flex w-full justify-start animate-fade-in">
                  <div className="flex gap-1.5 items-center px-2 py-4">
                    <div className="w-1.5 h-1.5 bg-neutral-600 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                    <div className="w-1.5 h-1.5 bg-neutral-600 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                    <div className="w-1.5 h-1.5 bg-neutral-600 rounded-full animate-bounce"></div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} className="h-4" />
            </div>
          )}
        </div>
      </main>

      {/* Input Form Area - Fixed at bottom of flex container */}
      <div className="flex-none w-full bg-[#0a0a0a] pt-2 pb-6 px-4">
        <form
          onSubmit={handleSendMessage}
          className="max-w-3xl mx-auto relative flex items-end group">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage(e as any);
              }
            }}
            placeholder="Ask any DSA query..."
            className="w-full bg-[#171717] border border-neutral-800 text-neutral-100 rounded-3xl pl-5 pr-14 py-4 focus:outline-none focus:border-neutral-600 focus:bg-[#1c1c1c] transition-all placeholder:text-neutral-500 resize-none min-h-[56px] max-h-48 scrollbar-none text-[15px]"
            rows={1}
            disabled={isLoading}
            style={{
              height: input ? "auto" : "56px",
            }}
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="absolute right-2 bottom-2 p-2.5 bg-white text-black hover:bg-neutral-200 disabled:bg-neutral-800 disabled:text-neutral-500 rounded-full transition-all flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round">
              <line x1="12" y1="19" x2="12" y2="5"></line>
              <polyline points="5 12 12 5 19 12"></polyline>
            </svg>
          </button>
        </form>
        <div className="text-center mt-3 max-w-3xl mx-auto">
          <span className="text-[11px] text-neutral-600 font-medium">
            Responses may be inaccurate. Check code blocks before deploying.
          </span>
        </div>
      </div>
    </div>
  );
}
