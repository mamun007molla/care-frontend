"use client";
import {
  AlertCircle, Camera, Cpu, Eye, HelpCircle, Image as ImageIcon,
  Lightbulb, MessageCircle, Sparkles, Stethoscope, X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, PageHeader, Spinner, Textarea,
} from "@/components/ui";
import { doctorAPI, errMsg } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn, formatBytes } from "@/lib/utils";


const CONFIDENCE_BADGE = {
  high:   { variant: "success", label: "High confidence"   },
  medium: { variant: "warn",    label: "Medium confidence" },
  low:    { variant: "default", label: "Low confidence"    },
};


export default function VQAPage() {
  const { user } = useAuthStore();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [question, setQuestion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [error, setError] = useState(null);

  // Manage preview URL lifecycle
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const dropzone = useDropzone({
    onDrop: (accepted) => accepted[0] && setFile(accepted[0]),
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
  });

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!file) return toast.error("Please select an image first");
    if (question.trim().length < 5) return toast.error("Please write a question");
    setSubmitting(true);
    setError(null);
    setAnswer(null);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("question", question.trim());
      const { data } = await doctorAPI.vqa(fd);
      setAnswer(data);
    } catch (e) {
      setError(errMsg(e, "AI analysis failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setQuestion("");
    setAnswer(null);
    setError(null);
  };

  const samples = [
    "What might be causing this rash on the arm?",
    "Is this wound healing properly?",
    "What does this swelling indicate?",
    "এই ফুসকুড়ি কি বিপজ্জনক?",
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medical Q&A"
        description="Upload a medical image and ask any question. AI will analyze and respond. Decision support only — always consult a doctor."
      />

      {/* Disclaimer banner */}
      <Card className="border-warn/30 bg-warn/5">
        <CardBody>
          <div className="flex items-start gap-2">
            <AlertCircle size={14} className="text-warn flex-shrink-0 mt-0.5" />
            <p className="text-xs text-text">
              <span className="font-semibold">Decision support only.</span>{" "}
              <span className="text-muted">
                AI analysis is for educational purposes. Always verify with a qualified
                doctor before making any health decisions.
              </span>
            </p>
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Upload + Question form */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-text flex items-center gap-2">
              <Camera size={16} className="text-accent" />
              Upload & Ask
            </h2>
          </CardHeader>
          <CardBody className="space-y-4">
            {/* Image upload area */}
            {preview ? (
              <div className="relative">
                <img src={preview} alt="preview"
                     className="max-h-64 w-auto mx-auto rounded-lg" />
                <button onClick={() => setFile(null)} type="button"
                  className="absolute top-2 right-2 p-1.5 rounded-full
                             bg-surface/90 border border-border hover:bg-surface">
                  <X size={14} />
                </button>
                <p className="text-xs text-muted text-center mt-2">
                  {file.name} ({formatBytes(file.size)})
                </p>
              </div>
            ) : (
              <div {...dropzone.getRootProps()}
                className={cn(
                  "rounded-xl p-8 text-center cursor-pointer text-sm border-2 border-dashed",
                  dropzone.isDragActive
                    ? "bg-accent/10 text-accent border-accent"
                    : "bg-surface2 text-muted border-border hover:text-text hover:border-accent/50"
                )}>
                <input {...dropzone.getInputProps()} />
                <ImageIcon size={28} className="mx-auto mb-2" />
                <p className="font-medium">Tap or drop a medical image</p>
                <p className="text-xs mt-1 opacity-70">JPG, PNG, WebP · max 10MB</p>
              </div>
            )}

            {/* Question textarea */}
            <Field label="Your question" required hint="Be specific — describe what you want to know">
              <Textarea rows={3} value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. What might be causing this rash?"
                maxLength={500} />
            </Field>

            {/* Sample questions */}
            <div>
              <p className="text-xs text-muted mb-1.5">💡 Examples:</p>
              <div className="flex flex-wrap gap-1.5">
                {samples.map((s, i) => (
                  <button key={i} type="button"
                    onClick={() => setQuestion(s)}
                    className="text-xs px-2 py-1 rounded-md bg-surface2 hover:bg-accent/10
                               text-muted hover:text-accent transition-colors">
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <Button onClick={handleSubmit} loading={submitting}
                    disabled={!file || question.trim().length < 5}
                    className="w-full">
              <Sparkles size={14} /> Ask AI
            </Button>
          </CardBody>
        </Card>

        {/* Right: Answer area */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-text flex items-center gap-2">
              <MessageCircle size={16} className="text-info" />
              AI Response
            </h2>
          </CardHeader>

          {submitting ? (
            <CardBody className="py-12 text-center">
              <Spinner size={28} />
              <p className="text-sm text-muted mt-3">Analyzing image and question...</p>
            </CardBody>
          ) : error ? (
            <CardBody className="py-8">
              <div className="flex items-start gap-2 p-3 bg-danger/10 border border-danger/30 rounded-lg">
                <AlertCircle size={14} className="text-danger flex-shrink-0 mt-0.5" />
                <p className="text-sm text-text">{error}</p>
              </div>
            </CardBody>
          ) : answer ? (
            <CardBody className="space-y-4">
              {/* AI provenance */}
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={answer.ai_provider === "ollama" ? "success" : "info"}>
                  <Cpu size={9} className="inline" /> {answer.ai_provider}
                </Badge>
                {answer.ai_fallback_used && (
                  <Badge variant="warn">fallback</Badge>
                )}
                {answer.confidence && CONFIDENCE_BADGE[answer.confidence] && (
                  <Badge variant={CONFIDENCE_BADGE[answer.confidence].variant}>
                    {CONFIDENCE_BADGE[answer.confidence].label}
                  </Badge>
                )}
              </div>

              {/* Main answer */}
              <Section icon={MessageCircle} color="text-accent" title="Answer">
                <p className="text-sm text-text leading-relaxed whitespace-pre-wrap">
                  {answer.answer}
                </p>
              </Section>

              {/* Observations */}
              {answer.observations?.length > 0 && (
                <Section icon={Eye} color="text-info" title="What AI sees in the image">
                  <ul className="space-y-1.5">
                    {answer.observations.map((o, i) => (
                      <li key={i} className="text-sm text-text flex items-start gap-2">
                        <span className="text-info">•</span>
                        <span>{o}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {/* Recommendations */}
              {answer.recommendations?.length > 0 && (
                <Section icon={Lightbulb} color="text-warn" title="Recommendations">
                  <ul className="space-y-1.5">
                    {answer.recommendations.map((r, i) => (
                      <li key={i} className="text-sm text-text flex items-start gap-2">
                        <span className="text-warn">→</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {/* Disclaimer */}
              {answer.disclaimer && (
                <div className="pt-3 border-t border-border">
                  <p className="text-xs text-muted italic flex items-start gap-1.5">
                    <Stethoscope size={11} className="flex-shrink-0 mt-0.5" />
                    {answer.disclaimer}
                  </p>
                </div>
              )}

              <Button onClick={handleReset} variant="ghost" size="sm" className="w-full">
                Ask another question
              </Button>
            </CardBody>
          ) : (
            <EmptyState
              icon={HelpCircle}
              title="No analysis yet"
              description="Upload an image and ask a question on the left to get started."
            />
          )}
        </Card>
      </div>
    </div>
  );
}


function Section({ icon: Icon, color, title, children }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
        <Icon size={11} className={color} />
        {title}
      </p>
      {children}
    </div>
  );
}
