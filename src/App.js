import { useState } from "react";
import { callLLM } from "./api.js";

import { Doughnut } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";

ChartJS.register(ArcElement, Tooltip, Legend);

function App() {
  const [inputText, setInputText] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeFeature, setActiveFeature] = useState("grammar");
  const [isLoading, setIsLoading] = useState(false);

  const [results, setResults] = useState({
    grammar: "",
    emotion: "",
    summary: "",
    tone: "", // 🔥 domain → tone
    translation: "",
  });

  // 감정 분석 수치 데이터 (도넛 그래프용)
  const [emotionData, setEmotionData] = useState({
    positive: 0,
    neutral: 0,
    negative: 0,
    label: "",
    explanation: "",
  });

  // 🔥 톤 기능에서 선택된 tone 보관
  const [selectedTone, setSelectedTone] = useState("");

  const toneList = [
    { key: "polite", label: "정중하게" },
    { key: "formal", label: "공손하게" },
    { key: "cold", label: "냉정하게" },
    { key: "casual", label: "캐주얼하게" },
    { key: "pro", label: "프로페셔널하게" },
    { key: "funny", label: "유머러스하게" },
  ];

  const featurePrompts = {
    grammar: `
너는 한국어 맞춤법 교정기이며, 절대 원본 의미를 바꾸지 않는다.

아래 문장의 맞춤법, 띄어쓰기, 조사 오류만 최소한으로 수정해라.

반드시 다음 JSON 형식을 "모든 필드를 빠짐없이" 포함하여 출력해라.
어느 하나라도 누락하면 안 된다. reason은 반드시 1~2문장으로 짧게 작성해라.

출력 형식(JSON):
{
  "original": "원본 문장",
  "corrected": "교정된 문장",
  "diff": [
    {
      "wrong": "잘못된 표현",
      "correct": "수정된 표현",
      "reason": "왜 틀렸는지 문법적으로 설명",
      "startIndex": 0,
      "endIndex": 0
    }
  ]
}

중요:
- diff 배열은 반드시 하나 이상 포함해라.
- reason은 반드시 존재해야 한다.
- startIndex, endIndex는 문자열 인덱스로 정확하게 계산하라.
- JSON 외에 다른 문장은 절대 출력하지 마라.

문장:
${inputText}
`,

    emotion: `
다음 문장의 감정을 분석해줘. 

1) positive/neutral/negative 점수를 0~100으로 제공하고  
2) label(감정 대표 단어)을 제공하고  
3) explanation(왜 그런 감정으로 판단했는지 자연스러운 한국어 설명)을 제공해라.

아래 JSON 형식으로만 출력해라:

{
  "positive": 0,
  "neutral": 0,
  "negative": 0,
  "label": "",
  "explanation": ""
}

문장:
${inputText}
`,

    summary: `다음 문장을 핵심만 요약해줘:\n\n${inputText}`,

    // 🔥 새 톤 변환 기능
    tone: (toneType) => `
너는 한국어 문장을 다양한 톤으로 바꿔주는 전문가다.
아래 문장을 "${toneType}" 톤으로 자연스럽고 매끄럽게 다시 작성해라.
원래 의미는 절대 바꾸지 말고, 톤만 바꿔라.

출력 형식(JSON):
{
  "tone": "${toneType}",
  "rewritten": "톤이 적용된 문장"
}

문장:
${inputText}
`,

    translation: `다음 문장을 문맥에 가장 자연스럽게 맞는 언어로 번역해줘. 기본은 영어:\n\n${inputText}`,
  };

  // 기능 선택
  const handleFeatureClick = async (type, toneType = null) => {
    if (!inputText.trim()) return;

    setActiveFeature(type);
    setIsLoading(true);

    let prompt;
    if (type === "tone") {
      setSelectedTone(toneType);
      prompt = featurePrompts.tone(toneType);
    } else {
      prompt = featurePrompts[type];
    }

    try {
      const output = await callLLM(prompt);
      const content = output?.choices?.[0]?.message?.content ?? "";

      if (type === "emotion") {
        const obj = JSON.parse(content.substring(content.indexOf("{")));
        setEmotionData(obj);
        setResults((prev) => ({ ...prev, emotion: "" }));
        return;
      }

      if (type === "grammar") {
        const obj = JSON.parse(content.substring(content.indexOf("{")));
        setResults((prev) => ({ ...prev, grammar: obj }));
        return;
      }

      if (type === "tone") {
        const obj = JSON.parse(content.substring(content.indexOf("{")));
        setResults((prev) => ({ ...prev, tone: obj.rewritten }));
        return;
      }

      setResults((prev) => ({ ...prev, [type]: content }));
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  // 도넛 그래프 데이터
  const donutData = {
    labels: ["긍정", "중립", "부정"],
    datasets: [
      {
        data: [emotionData.positive, emotionData.neutral, emotionData.negative],
        backgroundColor: ["#81c995", "#f3c363", "#e57373"],
        borderWidth: 2,
      },
    ],
  };

  // 렌더링
  function renderDiffText(original, diffList) {
    let elements = [];
    let cursor = 0;

    diffList.forEach((d, i) => {
      if (cursor < d.startIndex) {
        elements.push(
          <span key={`before-${i}`}>
            {original.slice(cursor, d.startIndex)}
          </span>
        );
      }

      elements.push(
        <span className="error-wrap" key={`wrong-${i}`}>
          <mark className="error-highlight">
            {original.slice(d.startIndex, d.endIndex)}
          </mark>
          <span className="bubble-trigger">💬</span>

          <div className="bubble-popup">
            <b>교정 이유:</b>
            <br />
            {d.reason}
            <br />
            <br />
            <b>수정:</b> {d.wrong} → {d.correct}
          </div>
        </span>
      );

      cursor = d.endIndex;
    });

    if (cursor < original.length) {
      elements.push(<span key="last">{original.slice(cursor)}</span>);
    }

    return elements;
  }

  return (
    <div className="container">
      <h1 className="app-title">Grammarly Korean</h1>

      <textarea
        className="input-box"
        placeholder="텍스트를 입력하세요…"
        value={inputText}
        onChange={(e) => setInputText(e.target.value)}
      />

      <button
        className="main-action-btn"
        onClick={() => {
          setIsModalOpen(true);
          handleFeatureClick("grammar");
        }}
      >
        분석하기
      </button>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="analysis-modal" onClick={(e) => e.stopPropagation()}>
            {/* 왼쪽 메뉴 */}
            <div className="side-menu">
              <button
                className={`side-button ${
                  activeFeature === "grammar" ? "active" : ""
                }`}
                onClick={() => handleFeatureClick("grammar")}
              >
                맞춤법 교정
              </button>

              <button
                className={`side-button ${
                  activeFeature === "emotion" ? "active" : ""
                }`}
                onClick={() => handleFeatureClick("emotion")}
              >
                감정 분석
              </button>

              <button
                className={`side-button ${
                  activeFeature === "summary" ? "active" : ""
                }`}
                onClick={() => handleFeatureClick("summary")}
              >
                문장 요약
              </button>

              {/* 🔥 기존 domain → tone */}
              <button
                className={`side-button ${
                  activeFeature === "tone" ? "active" : ""
                }`}
                onClick={() => setActiveFeature("tone")}
              >
                톤 변경
              </button>

              <button
                className={`side-button ${
                  activeFeature === "translation" ? "active" : ""
                }`}
                onClick={() => handleFeatureClick("translation")}
              >
                번역
              </button>
            </div>

            {/* 오른쪽 결과 화면 */}
            <div className="result-area">
              <h2 className="result-title">
                {
                  {
                    grammar: "맞춤법 및 문장 교정",
                    emotion: "감정 분석",
                    summary: "문장 요약",
                    tone: "톤 변경",
                    translation: "번역 결과",
                  }[activeFeature]
                }
              </h2>

              <div className="result-box">
                {isLoading && (
                  <div className="loading-text">🔍 분석 중입니다…</div>
                )}
                {/* 🔥 톤 변경 UI */}
                {activeFeature === "tone" && (
                  <div className="tone-panel">
                    <h3 className="tone-title">원하는 톤을 선택하세요</h3>

                    <div className="tone-button-box">
                      {toneList.map((t) => (
                        <button
                          key={t.key}
                          className={`tone-btn ${
                            selectedTone === t.label ? "selected" : ""
                          }`}
                          onClick={() => handleFeatureClick("tone", t.label)}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="tone-result-box">
                      {results.tone
                        ? `“ ${results.tone} ”`
                        : "왼쪽에서 톤을 선택하면 변환된 문장이 표시됩니다."}
                    </div>
                  </div>
                )}

                {/* 맞춤법 교정 UI */}
                {activeFeature === "grammar" &&
                  typeof results.grammar === "object" && (
                    <div className="grammar-section">
                      <div className="grammar-card original-card">
                        <h3 className="card-title">원본 문장</h3>
                        <p className="card-text">
                          {renderDiffText(
                            results.grammar.original,
                            results.grammar.diff
                          )}
                        </p>
                      </div>

                      <div className="grammar-card corrected-card">
                        <h3 className="card-title">교정된 문장</h3>
                        <p className="card-text">{results.grammar.corrected}</p>
                      </div>

                      <div className="grammar-card diff-list-card">
                        <h3 className="card-title">수정 목록</h3>
                        <ul className="diff-list">
                          {results.grammar.diff.map((d, i) => (
                            <li key={i} className="diff-item">
                              <span className="wrong-text">{d.wrong}</span> →{" "}
                              <span className="correct-text">{d.correct}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                {/* 문장 요약 UI */}
                {activeFeature === "summary" && results.summary && (
                  <div className="summary-section">
                    <div className="summary-card">
                      <h3 className="summary-title">
                        📌 입력된 텍스트 요약 결과
                      </h3>
                      <p className="summary-guide">
                        다음은 입력된 텍스트를 핵심만 정리한 요약 내용입니다:
                      </p>
                      <div className="summary-result-box">
                        “ {results.summary} ”
                      </div>
                    </div>
                  </div>
                )}
                {activeFeature === "emotion" && (
                  <div className="emotion-chart-section">
                    <h3 className="emotion-chart-title">
                      감정 점수 도넛 그래프
                    </h3>
                    <div className="emotion-chart-wrapper">
                      <Doughnut data={donutData} />
                    </div>
                    <p className="emotion-label-text">
                      감정 라벨: <b>{emotionData.label}</b>
                    </p>
                    <p className="emotion-explain-text">
                      {emotionData.explanation || ""}
                    </p>
                  </div>
                )}
                {/* 기본 텍스트 출력 */}
                {activeFeature !== "grammar" &&
                  activeFeature !== "summary" &&
                  activeFeature !== "tone" &&
                  activeFeature !== "emotion" &&
                  (results[activeFeature] ||
                    "왼쪽에서 기능을 선택해 분석을 실행하세요.")}
              </div>
            </div>

            <button
              className="modal-close"
              onClick={() => {
                setIsModalOpen(false);

                setResults({
                  grammar: "",
                  emotion: "",
                  summary: "",
                  tone: "",
                  translation: "",
                });

                setEmotionData({
                  positive: 0,
                  neutral: 0,
                  negative: 0,
                  label: "",
                  explanation: "",
                });

                setSelectedTone("");
                setActiveFeature("grammar");
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
