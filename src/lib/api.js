"use client";
import axios from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

const api = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json" },
  // Allow uploads up to 200 MB and AI calls up to 3 min
  timeout:    180_000,
  maxContentLength:  200 * 1024 * 1024,
  maxBodyLength:     200 * 1024 * 1024,
});

// ─── Attach token on each request ─────────────────────────────────────────────
api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const t = localStorage.getItem("careai_token");
    if (t) config.headers.Authorization = `Bearer ${t}`;
  }
  return config;
});

// ─── Auto-redirect on 401 ─────────────────────────────────────────────────────
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && typeof window !== "undefined") {
      const onLoginPage = window.location.pathname.startsWith("/login");
      if (!onLoginPage) {
        localStorage.removeItem("careai_token");
        localStorage.removeItem("careai_user");
        window.location.href = "/login";
      }
    }
    return Promise.reject(err);
  }
);

// Helper to extract a useful error message from an axios error
export function errMsg(err, fallback = "Something went wrong") {
  // Network error (no response) — backend unreachable
  if (err?.code === "ERR_NETWORK") {
    return "Cannot reach the server. Make sure the backend is running and CORS is configured.";
  }
  // Timeout
  if (err?.code === "ECONNABORTED") {
    return "Request timed out. The file may be too large or the AI is slow — try again.";
  }
  // 503 with AI error — show the actionable message
  if (err?.response?.status === 503 && err?.response?.data?.ai_error) {
    return err.response.data.detail;
  }
  // Pydantic validation errors come as array of {loc, msg, type}
  const detail = err?.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => `${d.loc?.slice(-1)[0] || "field"}: ${d.msg}`).join(", ");
  }
  return (
    detail ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export default api;

// ════════════════════════════════════════════════════════════════════════════
// Endpoint groups
// ════════════════════════════════════════════════════════════════════════════
export const authAPI = {
  register: (data) => api.post("/auth/register", data),
  login:    (data) => api.post("/auth/login", data),
  me:       ()     => api.get("/auth/me"),
};

export const linksAPI = {
  linkToPatient: (data)    => api.post("/links/to-patient", data),
  myDoctors:     ()        => api.get("/links/my-doctors"),
  myFamily:      ()        => api.get("/links/my-family"),
  myPatients:    ()        => api.get("/links/my-patients"),
  setPrimary:    (linkId)  => api.patch(`/links/${linkId}/set-primary`),
  unlink:        (linkId)  => api.delete(`/links/${linkId}`),
};

export const aiAPI = {
  status:     () => api.get("/ai/status"),
  resetCache: () => api.post("/ai/reset-cache"),
};

export const filesAPI = {
  getMeta: (id) => api.get(`/files/${id}/meta`),
  delete:  (id) => api.delete(`/files/${id}`),
};

// Module 1
export const physicalAPI = {
  // Activity log
  listActivities:   (patientId)        => api.get("/physical/activities",       { params: patientId ? { patient_id: patientId } : {} }),
  createActivity:   (data)             => api.post("/physical/activities", data),
  deleteActivity:   (id)               => api.delete(`/physical/activities/${id}`),
  activityStats:    (patientId)        => api.get("/physical/activities/stats", { params: patientId ? { patient_id: patientId } : {} }),

  // Routines
  listRoutines:     (patientId)        => api.get("/physical/routines",         { params: patientId ? { patient_id: patientId } : {} }),
  createRoutine:    (data)             => api.post("/physical/routines", data),
  updateRoutine:    (id, data)         => api.put(`/physical/routines/${id}`, data),
  deleteRoutine:    (id)               => api.delete(`/physical/routines/${id}`),

  // Medication verify (multipart)
  verifyMedication: (formData)         => api.post("/physical/verify-medication", formData,
                                            { headers: { "Content-Type": "multipart/form-data" } }),
  verifyHistory:    (patientId)        => api.get("/physical/verify-medication/history",
                                            { params: patientId ? { patient_id: patientId } : {} }),

  // Fall detection (multipart, long timeout)
  detectFall:       (formData)         => api.post("/physical/detect-fall", formData,
                                            { headers: { "Content-Type": "multipart/form-data" }, timeout: 5 * 60 * 1000 }),
  fallHistory:      (patientId)        => api.get("/physical/fall-detection/history",
                                            { params: patientId ? { patient_id: patientId } : {} }),
};

// Module 2 — Health Management
export const healthAPI = {
  // Visits
  listVisits:      (patientId)     => api.get("/health/visits",
                                        { params: patientId ? { patient_id: patientId } : {} }),
  getVisit:        (id)            => api.get(`/health/visits/${id}`),
  createVisit:     (data)          => api.post("/health/visits", data),
  updateVisit:     (id, data)      => api.patch(`/health/visits/${id}`, data),
  deleteVisit:     (id)            => api.delete(`/health/visits/${id}`),

  // Visit attachments
  attachToVisit:   (visitId, fd)   => api.post(`/health/visits/${visitId}/attach`, fd,
                                        { headers: { "Content-Type": "multipart/form-data" } }),
  deleteAttachment:(id)            => api.delete(`/health/attachments/${id}`),

  // Meals
  listMeals:       (patientId)     => api.get("/health/meals",
                                        { params: patientId ? { patient_id: patientId } : {} }),
  createMeal:      (data)          => api.post("/health/meals", data),
  updateMeal:      (id, data)      => api.patch(`/health/meals/${id}`, data),
  deleteMeal:      (id)            => api.delete(`/health/meals/${id}`),
  estimateMeal:    (fd)            => api.post("/health/meals/estimate", fd,
                                        { headers: { "Content-Type": "multipart/form-data" } }),
  dailySummary:    (patientId, date) => api.get("/health/meals/summary",
                                        { params: { ...(patientId ? { patient_id: patientId } : {}),
                                                    ...(date ? { date } : {}) } }),
};

// Notifications
export const notificationsAPI = {
  list:        (onlyUnread)    => api.get("/notifications",
                                    { params: onlyUnread ? { only_unread: true } : {} }),
  stats:       ()              => api.get("/notifications/stats"),
  markRead:    (id)            => api.post(`/notifications/${id}/read`),
  markAllRead: ()              => api.post("/notifications/mark-all-read"),
  delete:      (id)            => api.delete(`/notifications/${id}`),
};

// Medication Reminder + Prescriptions
export const reminderAPI = {
  todaysMeds:    (patientId)        => api.get("/reminder/medications/today",
                                          { params: patientId ? { patient_id: patientId } : {} }),
  takeMed:       (data)             => api.post("/reminder/medications/take", data),
  streak:        (patientId)        => api.get("/reminder/medications/streak",
                                          { params: patientId ? { patient_id: patientId } : {} }),
  history:       (patientId)        => api.get("/reminder/medications/history",
                                          { params: patientId ? { patient_id: patientId } : {} }),
};

export const prescriptionsAPI = {
  // Visit-based prescriptions (created by doctors during visits)
  list:           (patientId)        => api.get("/prescriptions",
                                          { params: patientId ? { patient_id: patientId } : {} }),
  summarize:      (text)             => api.post("/prescriptions/summarize", { text }),
  summarizeAttachment: (fileId)      => api.post(`/prescriptions/summarize-attachment/${fileId}`),
};

// Standalone prescriptions (uploaded by patient/family from external doctors)
export const uploadedPrescriptionsAPI = {
  list:    (patientId)               => api.get("/uploaded-prescriptions",
                                          { params: patientId ? { patient_id: patientId } : {} }),
  upload:  (formData)                => api.post("/uploaded-prescriptions", formData,
                                          { headers: { "Content-Type": "multipart/form-data" } }),
  get:     (id)                      => api.get(`/uploaded-prescriptions/${id}`),
  delete:  (id)                      => api.delete(`/uploaded-prescriptions/${id}`),
};

// Module 3 — Mental Health
export const mentalAPI = {
  // Mood
  createMood:    (data)             => api.post("/mental/mood", data),
  listMood:      (patientId)        => api.get("/mental/mood",
                                          { params: patientId ? { patient_id: patientId } : {} }),
  moodSummary:   (patientId, days)  => api.get("/mental/mood/summary",
                                          { params: { ...(patientId ? { patient_id: patientId } : {}),
                                                      ...(days ? { days } : {}) } }),
  deleteMood:    (id)               => api.delete(`/mental/mood/${id}`),

  // Chat
  createSession:    (persona)        => api.post("/mental/chat/sessions", { persona }),
  listSessions:     ()               => api.get("/mental/chat/sessions"),
  listMessages:     (sessionId)      => api.get(`/mental/chat/sessions/${sessionId}/messages`),
  sendMessage:      (sessionId, content) => api.post(`/mental/chat/sessions/${sessionId}/messages`,
                                            { content }),
  deleteSession:    (sessionId)      => api.delete(`/mental/chat/sessions/${sessionId}`),

  // Recommendations
  listRecs:         (patientId, statusFilter) => api.get("/mental/recommendations",
                      { params: { ...(patientId ? { patient_id: patientId } : {}),
                                  ...(statusFilter ? { status_filter: statusFilter } : {}) } }),
  generateRecs:     (patientId, days) => api.post("/mental/recommendations/generate",
                      { days_lookback: days || 7 },
                      { params: patientId ? { patient_id: patientId } : {} }),
  dismissRec:       (id)             => api.post(`/mental/recommendations/${id}/dismiss`),
  saveRec:          (id)             => api.post(`/mental/recommendations/${id}/save`),
};

// Module 4 — Doctor Support
export const doctorAPI = {
  classify:        (fd)              => api.post("/doctor/classify", fd,
                                            { headers: { "Content-Type": "multipart/form-data" } }),
  listClassify:    (patientId)       => api.get("/doctor/classify",
                                            { params: patientId ? { patient_id: patientId } : {} }),
  getClassify:     (id)              => api.get(`/doctor/classify/${id}`),
  updateDiagnosis: (id, diagnosis)   => api.patch(`/doctor/classify/${id}`,
                                            { doctor_diagnosis: diagnosis }),
  deleteClassify:  (id)              => api.delete(`/doctor/classify/${id}`),

  summarize:       (data)            => api.post("/doctor/summarize", data),
  listSummaries:   (patientId)       => api.get("/doctor/summarize",
                                            { params: patientId ? { patient_id: patientId } : {} }),
  getSummary:      (id)              => api.get(`/doctor/summarize/${id}`),
  deleteSummary:   (id)              => api.delete(`/doctor/summarize/${id}`),

  // Medical VQA — image + question → AI answer
  vqa:             (fd)              => api.post("/doctor/vqa", fd,
                                            { headers: { "Content-Type": "multipart/form-data" } }),
};

// Module 5 — Family & Emergency
export const familyAPI = {
  // SOS
  triggerSOS:      (data)            => api.post("/family/sos", data),
  listSOS:         (patientId, statusFilter) => api.get("/family/sos",
                                            { params: { ...(patientId ? { patient_id: patientId } : {}),
                                                        ...(statusFilter ? { status_filter: statusFilter } : {}) } }),
  getSOS:          (id)              => api.get(`/family/sos/${id}`),
  ackSOS:          (id)              => api.post(`/family/sos/${id}/acknowledge`),
  resolveSOS:      (id, note, falseAlarm) => api.post(`/family/sos/${id}/resolve`,
                                            { note, false_alarm: !!falseAlarm }),

  // Messaging
  listThreads:     ()                => api.get("/family/threads"),
  listMessages:    (patientId)       => api.get(`/family/threads/${patientId}/messages`),
  sendMessage:     (patientId, content) => api.post(`/family/threads/${patientId}/messages`, { content }),

  // Digests
  listDigests:     (patientId)       => api.get("/family/digests",
                                            { params: patientId ? { patient_id: patientId } : {} }),
  generateDigest:  (patientId)       => api.post("/family/digests/generate",
                                            null, { params: patientId ? { patient_id: patientId } : {} }),
};
