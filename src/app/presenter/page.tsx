"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Question = {
  id: string;
  question: string;
  options: string[];
};

type Vote = {
  id: string;
  question_id: string;
  answer: string;
};

export default function PresenterPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [votes, setVotes] = useState<Vote[]>([]);

  async function loadQuestions() {
    const { data } = await supabase.from("questions").select("*");
    if (data) setQuestions(data as Question[]);
  }

  async function loadState() {
    const { data } = await supabase.from("session_state").select("*").single();

    if (data) {
      // QUICK UNBLOCK: cast to any
      const qid = (data as any).current_question_id as string | null;
      setCurrentId(qid);
      loadVotes(qid);
    }
  }

  async function loadVotes(qid: string | null) {
    if (!qid) return;

    const { data } = await supabase
      .from("votes")
      .select("*")
      .eq("question_id", qid);

    if (data) setVotes(data as Vote[]);
  }

  async function setQuestion(qid: string) {
    // update session state
    await (supabase as any)
      .from("session_state")
      .update({ current_question_id: qid })
      .eq("id", 1);

    setCurrentId(qid);
    setVotes([]);
  }

  useEffect(() => {
    loadQuestions();
    loadState();

    const voteChannel = supabase
      .channel("votes_live")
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

    return () => {
      supabase.removeChannel(voteChannel);
    };
  }, [currentId]);

  // Aggregate results
  const results = votes.reduce<Record<string, number>>((acc, v) => {
    acc[v.answer] = (acc[v.answer] || 0) + 1;
    return acc;
  }, {});

  // Total votes
  const total = Object.values(results).reduce((a, b) => a + b, 0);

  return (
    <div className="w-full h-full flex flex-col items-center justify-evenly space-y-8 bg-linear-to-b from-[#fed9c9] to-[#fed9c987] p-4">
      <div className="flex flex-col items-center">
        <h1>Vue Presentateur</h1>

        <button
          style={{
            marginTop: "20px",
            backgroundColor: "#e74c3c",
            color: "white",
            padding: "10px 20px",
            border: "none",
            borderRadius: "5px",
            cursor: "pointer",
          }}
          onClick={async () => {
            if (!confirm("Are you sure you want to clear all votes?")) return;

            await (supabase as any)
              .from("votes")
              .delete()
              .eq("question_id", currentId);

            setVotes([]);
          }}
        >
          Réinitialiser les votes
        </button>
      </div>

      <div className="flex flex-col items-center space-y-12 w-full max-w-2xl">
        {/* Questions */}
        <div className="flex flex-col space-y-5 w-full">
          {questions.map((q) => (
            <button
              key={q.id}
              className="bg-[#fd5108] hover:bg-[#e1e1e1] active:bg-[#e14907] text-white px-8 py-4 rounded-md"
              onClick={() => setQuestion(q.id)}
            >
              {q.question}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="flex-col w-full space-y-4 ">
          <h2 className="font-bold text-lg">Résultats du vote</h2>

          <div className="w-full space-y-3">
            {Object.entries(results).map(([opt, count]) => {
              const percentage = total ? (count / total) * 100 : 0;

              return (
                <div key={opt} className="w-full space-y-2">
                  <p>{opt}</p>
                  <div className="w-full bg-[#fd520846] rounded-md overflow-hidden">
                    <div
                      className="flex justify-between bg-[#fd5108] py-3 px-4 text-white transition-all duration-300"
                      style={{
                        width: `${percentage}%`,
                        minWidth: "60px",
                      }}
                    >
                      <p>{count}</p>
                    </div>
                  </div>
                </div>
              );
            })}

            {total === 0 && (
              <p className="text-gray-500">Aucun vote pour le moment</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
