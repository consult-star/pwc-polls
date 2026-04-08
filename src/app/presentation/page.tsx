"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import Image from "next/image";

type Vote = {
  id: string;
  question_id: string;
  answer: string;
};

type Question = {
  id: string;
  question: string;
};

export default function Presentation() {
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [question, setQuestion] = useState<string>("");
  const [votes, setVotes] = useState<Vote[]>([]);

  async function loadState() {
    const { data } = await supabase.from("session_state").select("*").single();

    if (data) {
      const qid = (data as any).current_question_id as string | null;
      setCurrentId(qid);

      // fetch question text if qid exists
      if (qid) {
        const { data: q } = await supabase
          .from("questions")
          .select("question")
          .eq("id", qid)
          .single();

        if (q) setQuestion((q as any).question);
        loadVotes(qid);
      } else {
        setQuestion("");
        setVotes([]);
      }
    }
  }

  async function loadVotes(qid: string) {
    const { data } = await supabase
      .from("votes")
      .select("*")
      .eq("question_id", qid);
    if (data) setVotes(data);
  }

  useEffect(() => {
    loadState();

    const voteChannel = supabase
      .channel("votes_live_presentation")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "votes" },
        (payload) => {
          const newVote = payload.new as Vote;
          if (newVote.question_id === currentId) {
            setVotes((prev) => [...prev, newVote]);
          }
        },
      )
      .subscribe();

    const stateChannel = supabase
      .channel("state_changes")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "session_state" },
        (payload) => {
          const newId = (payload.new as any).current_question_id as
            | string
            | null;
          setCurrentId(newId);
          setVotes([]);
          loadState();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(voteChannel);
      supabase.removeChannel(stateChannel);
    };
  }, [currentId]);

  // AGGREGATE VOTES
  const results = votes.reduce<Record<string, number>>((acc, v) => {
    acc[v.answer] = (acc[v.answer] || 0) + 1;
    return acc;
  }, {});
  const total = Object.values(results).reduce((a, b) => a + b, 0);
  const sorted = Object.entries(results).sort((a, b) => b[1] - a[1]);

  return (
    <div className="w-screen h-screen bg-linear-to-b from-[#fd520856] to-[#ffffff] text-black flex flex-col items-center justify-evenly p-16">
      {/* Logos */}
      <div className="absolute top-8 space-x-10 pt-2">
        <div className="flex space-x-16">
          <Image src={"/pwc.svg"} width={100} height={100} alt="pwc" />
          <Image src={"/gitex.png"} width={100} height={100} alt="gitex" />
        </div>
      </div>

      {/* Question */}
      <div>
        <h1 className="text-5xl font-bold mb-16 text-center max-w-4xl">
          {question || "En attente..."}
        </h1>

        {/* Results */}
        <div className="w-full max-w-5xl space-y-8">
          {sorted.map(([opt, count]) => {
            const percentage = total ? (count / total) * 100 : 0;
            return (
              <div key={opt} className="w-full">
                <div className="flex justify-between text-2xl mb-2">
                  <span>{opt}</span>
                  <span>
                    {count} ({Math.round(percentage)}%)
                  </span>
                </div>
                <div className="w-full bg-[#fd52083f] h-10 rounded-lg overflow-hidden">
                  <div
                    className="bg-[#fd5108] h-full transition-all duration-500"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
          {total === 0 && (
            <p className="text-center text-gray-400 text-2xl mt-10">
              Aucun vote pour le moment
            </p>
          )}
        </div>
      </div>

      {/* Total votes */}
      <div className="absolute bottom-10 right-10 text-xl text-gray-400">
        {total} votes
      </div>
    </div>
  );
}
