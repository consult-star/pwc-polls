"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { getUserId } from "@/lib/user";
import Image from "next/image";

type Question = {
  id: string;
  question: string;
  options: string[];
};

type SessionState = {
  id: number;
  current_question_id: string | null;
};

export default function Audience() {
  const [question, setQuestion] = useState<Question | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasVoted, setHasVoted] = useState(false);

  const userId = getUserId();

  async function loadQuestion() {
    setLoading(true);

    // ✅ Get session state (FIXED TYPING)
    const { data: state, error: stateError } = (await supabase
      .from("session_state")
      .select("*")
      .single()) as { data: SessionState | null; error: any };

    if (stateError) {
      console.error("Session state error:", stateError.message);
      setLoading(false);
      return;
    }

    if (!state?.current_question_id) {
      setQuestion(null);
      setHasVoted(false);
      setLoading(false);
      return;
    }

    // ✅ Get current question
    const { data: q, error: qError } = await supabase
      .from("questions")
      .select("*")
      .eq("id", state.current_question_id)
      .single();

    if (qError) {
      console.error("Question fetch error:", qError.message);
      setLoading(false);
      return;
    }

    setQuestion(q as Question);

    // ✅ Check if user already voted (SAFE)
    const { data: vote } = await supabase
      .from("votes")
      .select("id")
      .eq("question_id", state.current_question_id)
      .eq("user_id", userId)
      .maybeSingle();

    setHasVoted(!!vote);
    setLoading(false);
  }

  useEffect(() => {
    loadQuestion();

    // ✅ Realtime listener for question changes
    const channel = supabase
      .channel("session_state_changes")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "session_state" },
        () => {
          loadQuestion();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function vote(answer: string) {
    if (!question || hasVoted) return;

    const { error } = await (supabase as any)
      .from("votes")
      .insert({ question_id: question.id, answer, user_id: userId });

    if (error) {
      console.log("Vote rejected:", error.message);
      return;
    }

    setHasVoted(true);
  }

  // ================= UI =================

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center space-y-8 bg-linear-to-b from-[#fed9c9] to-[#fed9c987]">
        <div className="flex space-x-10 pt-2">
          <Image src={"/pwc.svg"} width={100} height={100} alt="pwc" />
          <Image src={"/gitex.png"} width={100} height={100} alt="gitex" />
        </div>
        <p>Chargement...</p>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <p>En attente de la prochaine Question...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col p-4 items-center justify-center space-y-16 w-full h-full bg-linear-to-b from-[#fd520856] to-[#ffffff]">
      {/* Logos */}
      <div className="flex space-x-10 pt-2">
        <Image src={"/pwc.svg"} width={100} height={100} alt="pwc" />
        <Image src={"/gitex.png"} width={100} height={100} alt="gitex" />
      </div>

      {/* Question */}
      <div className="space-y-4 flex flex-col px-4 text-center">
        <p className="bg-[#fd5108] w-fit px-4 py-1 rounded-sm text-white mx-auto">
          Question
        </p>
        <h1 className="text-3xl font-semibold text-[#fd5108]">
          {question.question}
        </h1>
      </div>

      {/* Options */}
      <div className="flex flex-col space-y-2 w-full lg:w-[60%]">
        {question.options.map((opt, index) => (
          <button
            key={opt}
            onClick={() => vote(opt)}
            disabled={hasVoted}
            className={`flex flex-row p-8 space-x-8 text-left items-center rounded-md transition
              ${
                hasVoted
                  ? "bg-[#b83f0b50] cursor-not-allowed text-[#95360e50]"
                  : "bg-[#fd5108] hover:bg-[#e1e1e1] active:bg-[#e14907] text-white"
              }`}
          >
            {/* Index bubble */}
            <div
              className={`${
                hasVoted ? "bg-[#b83f0b50] text-[#95360e50]" : "bg-[#d94302]"
              } text-white font-bold text-sm flex items-center justify-center w-8 h-8 rounded-full`}
            >
              {index + 1}
            </div>

            {/* Option text */}
            <div>{opt}</div>
          </button>
        ))}
      </div>

      {/* Optional feedback */}
      {hasVoted && (
        <p className="text-[#fd5108] font-medium">✅ Vote enregistré !</p>
      )}
    </div>
  );
}
