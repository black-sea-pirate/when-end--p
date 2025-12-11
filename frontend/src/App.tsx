import React, { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";
import { apiClient, Event, CreateEventData } from "./lib/api";
import { useCountdown } from "./hooks/useCountdown";
import { useTheme } from "./hooks/useTheme";
import "./index.css";

// Color bucket helper
const getColorClasses = (colorBucket: string | null) => {
  switch (colorBucket) {
    case "RED":
      return "bg-red-500/20 border-red-500";
    case "ORANGE":
      return "bg-orange-500/20 border-orange-500";
    case "YELLOW":
      return "bg-yellow-500/20 border-yellow-500";
    case "GREEN":
      return "bg-green-500/20 border-green-500";
    case "CYAN":
      return "bg-cyan-500/20 border-cyan-500";
    case "BLUE":
      return "bg-blue-500/20 border-blue-500";
    case "PURPLE":
      return "bg-purple-500/20 border-purple-500";
    default:
      return "bg-gray-500/20 border-gray-500";
  }
};

// Event Card Component (List View)
function EventCard({
  event,
  serverNow,
  onClick,
}: {
  event: Event;
  serverNow: string;
  onClick: () => void;
}) {
  const countdown = useCountdown(event.effective_due_at, serverNow);
  const colorClasses = getColorClasses(event.color_bucket);

  return (
    <div
      onClick={onClick}
      className={`p-3 md:p-4 rounded-lg border-2 cursor-pointer hover:shadow-lg transition ${colorClasses} flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-4`}
    >
      <div className="flex-1 min-w-0 w-full sm:w-auto">
        <h3 className="font-bold text-base md:text-lg mb-1 truncate">
          {event.title}
        </h3>
        {event.description && (
          <p className="text-xs md:text-sm text-muted-foreground line-clamp-1 break-words">
            {event.description}
          </p>
        )}
        {event.repeat_interval !== "none" && (
          <div className="mt-1 text-xs text-muted-foreground">
            🔄 Repeats {event.repeat_interval}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0 w-full sm:w-auto justify-between sm:justify-end">
        <span className="text-xl md:text-2xl font-mono font-bold">
          {countdown.formatted}
        </span>
        <span className="text-xs px-2 py-1 bg-black/10 dark:bg-white/10 rounded whitespace-nowrap">
          {event.color_bucket || "OVERDUE"}
        </span>
      </div>
    </div>
  );
}

// Main App
function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/finished" element={<FinishedPage />} />
      <Route path="/share/:token" element={<SharePage />} />
    </Routes>
  );
}

// Home Page
function HomePage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [serverNow, setServerNow] = useState<string>(new Date().toISOString());
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    loadUser();
    loadEvents();
  }, []);

  const loadUser = async () => {
    try {
      const userData = await apiClient.getCurrentUser();
      setUser(userData);
    } catch (error) {
      console.error("Not authenticated");
    }
  };

  const loadEvents = async () => {
    try {
      setLoading(true);
      const data = await apiClient.listEvents({ q: searchQuery });
      setEvents(data.items);
      setServerNow(data.server_now);
    } catch (error) {
      console.error("Failed to load events:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = () => {
    window.location.href = "/api/auth/google/login";
  };

  const handleLogout = async () => {
    await apiClient.logout();
    setUser(null);
    window.location.reload();
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const handleCreateEvent = async (data: CreateEventData, files?: File[]) => {
    try {
      console.log("Creating event with data:", data);
      const newEvent = await apiClient.createEvent(data);

      // Upload attachments if any
      if (files && files.length > 0) {
        for (const file of files) {
          try {
            await apiClient.uploadAttachment(newEvent.id, file);
          } catch (error) {
            console.error("Failed to upload file:", file.name, error);
          }
        }
      }

      setShowCreateModal(false);
      loadEvents();
    } catch (error) {
      console.error("Failed to create event:", error);
      alert("Failed to create event");
    }
  };

  // Удаление события: confirm только в модалке!
  const handleDeleteEvent = async (id: string, afterDelete?: () => void) => {
    try {
      await apiClient.deleteEvent(id);
      await loadEvents();
      if (afterDelete) afterDelete();
    } catch (error) {
      console.error("Failed to delete event:", error);
    }
  };

  const handleShare = async (eventId: string) => {
    try {
      const result = await apiClient.createShareToken(eventId);
      navigator.clipboard.writeText(result.share_url);
      alert("Share link copied to clipboard!");
    } catch (error) {
      console.error("Failed to create share link:", error);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="when-end"
              className="h-12 w-12 md:h-16 md:w-16 flex-shrink-0 object-contain"
            />
            <h1 className="text-xl md:text-2xl font-bold">when-end</h1>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && loadEvents()}
              className="hidden sm:block px-3 py-2 border rounded-lg bg-background w-32 md:w-auto"
            />
            <button
              onClick={toggleTheme}
              className="p-2 border rounded-lg hover:bg-accent"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? "☀️" : "🌙"}
            </button>
            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-sm">{user.name}</span>
                <button
                  onClick={handleLogout}
                  className="px-2 md:px-3 py-2 border rounded-lg hover:bg-accent text-xs md:text-sm"
                >
                  Logout
                </button>
              </div>
            ) : (
              <button
                onClick={handleLogin}
                className="px-2 md:px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 text-xs md:text-sm whitespace-nowrap"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="border-b">
        <div className="container mx-auto px-4 flex gap-4">
          <Link
            to="/"
            className="px-4 py-2 border-b-2 border-primary font-medium"
          >
            Upcoming
          </Link>
          <Link
            to="/finished"
            className="px-4 py-2 border-b-2 border-transparent hover:border-primary/50"
          >
            Finished
          </Link>
        </div>
      </div>

      {/* Content */}
      <main className="container mx-auto px-4 py-8">
        {!user ? (
          <div className="text-center py-12">
            <p className="text-xl mb-4">
              Sign in to create and manage your events
            </p>
            <button
              onClick={handleLogin}
              className="px-6 py-3 bg-primary text-primary-foreground rounded-lg text-lg"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <>
            <div className="mb-6 flex justify-between items-center">
              <h2 className="text-xl font-bold">Your Events</h2>
              <button
                onClick={() => setShowCreateModal(true)}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90"
              >
                + New Event
              </button>
            </div>

            {loading ? (
              <div className="text-center py-12">Loading...</div>
            ) : events.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                No events yet. Create your first countdown!
              </div>
            ) : (
              <div className="max-w-4xl mx-auto space-y-3">
                {events.map((event) => (
                  <div key={event.id} className="relative group">
                    <EventCard
                      event={event}
                      serverNow={serverNow}
                      onClick={() => setSelectedEvent(event)}
                    />
                    <div className="absolute top-2 right-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition flex gap-1 md:gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleShare(event.id);
                        }}
                        className="p-2 bg-blue-500 text-white rounded-lg shadow-lg hover:bg-blue-600 transition"
                        aria-label="Share event"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                          />
                        </svg>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteEvent(event.id);
                        }}
                        className="p-2 bg-red-500 text-white rounded-lg shadow-lg hover:bg-red-600 transition"
                        aria-label="Delete event"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Create Modal */}
      {showCreateModal && (
        <CreateEventModal
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateEvent}
        />
      )}

      {/* Event Details Modal */}
      {selectedEvent && (
        <EventDetailsModal
          event={selectedEvent}
          serverNow={serverNow}
          onClose={() => setSelectedEvent(null)}
          onDelete={(id) => handleDeleteEvent(id, () => setSelectedEvent(null))}
        />
      )}
    </div>
  );
}

// Create Event Modal
function CreateEventModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (data: CreateEventData, files?: File[]) => void;
}) {
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    event_date: "",
    repeat_interval: "none" as "none" | "day" | "week" | "month" | "year",
  });
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setSelectedFiles(Array.from(e.target.files));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(
      {
        title: formData.title,
        description: formData.description || null,
        event_date: new Date(formData.event_date).toISOString(),
        repeat_interval: formData.repeat_interval,
      },
      selectedFiles.length > 0 ? selectedFiles : undefined
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-background border rounded-lg p-4 md:p-6 max-w-md w-full max-h-[90vh] overflow-y-auto">
        <h2 className="text-lg md:text-xl font-bold mb-4">Create New Event</h2>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Title *</label>
              <input
                type="text"
                required
                maxLength={120}
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Description
              </label>
              <textarea
                maxLength={2000}
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg bg-background"
                rows={3}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Date & Time *
              </label>
              <input
                type="datetime-local"
                required
                value={formData.event_date}
                onChange={(e) =>
                  setFormData({ ...formData, event_date: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg bg-background"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Repeat</label>
              <select
                value={formData.repeat_interval}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    repeat_interval: e.target.value as any,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg bg-background"
              >
                <option value="none">None</option>
                <option value="day">Daily</option>
                <option value="week">Weekly</option>
                <option value="month">Monthly</option>
                <option value="year">Yearly</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Attachments (Images/Videos)
              </label>
              <input
                type="file"
                multiple
                accept="image/*,video/*"
                onChange={handleFileChange}
                className="w-full px-3 py-2 border rounded-lg bg-background file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:bg-primary file:text-primary-foreground hover:file:opacity-90"
              />
              {selectedFiles.length > 0 && (
                <div className="mt-2 text-xs text-muted-foreground">
                  Selected: {selectedFiles.map((f) => f.name).join(", ")}
                </div>
              )}
            </div>
          </div>
          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90"
            >
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Event Details Modal
function EventDetailsModal({
  event,
  serverNow,
  onClose,
  onDelete,
}: {
  event: Event;
  serverNow: string;
  onClose: () => void;
  onDelete: (id: string) => void;
}) {
  const countdown = useCountdown(event.effective_due_at, serverNow);
  const colorClasses = getColorClasses(event.color_bucket);

  const handleDelete = () => {
    if (confirm("Delete this event?")) {
      onDelete(event.id);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-2 md:p-4">
      <div className="bg-background border rounded-lg max-w-2xl w-full max-h-[95vh] md:max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className={`p-4 md:p-6 border-b-4 ${colorClasses}`}>
          <div className="flex items-start justify-between gap-2 md:gap-4">
            <div className="flex-1 min-w-0">
              <h2 className="text-xl md:text-2xl font-bold mb-2 break-words overflow-wrap-anywhere">
                {event.title}
              </h2>
              <div className="text-2xl md:text-3xl font-mono font-bold">
                {countdown.formatted}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-accent rounded-lg flex-shrink-0 transition"
              aria-label="Close"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 md:p-6 space-y-4">
          {/* Description */}
          {event.description && (
            <div>
              <h3 className="font-semibold mb-2">Description</h3>
              <p className="text-muted-foreground whitespace-pre-wrap break-words overflow-wrap-anywhere">
                {event.description}
              </p>
            </div>
          )}

          {/* Event Details */}
          <div>
            <h3 className="font-semibold mb-2">Details</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date:</span>
                <span>{new Date(event.event_date).toLocaleString()}</span>
              </div>
              {event.repeat_interval !== "none" && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Repeats:</span>
                  <span>{event.repeat_interval}</span>
                </div>
              )}
              {event.next_occurrence && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Next:</span>
                  <span>
                    {new Date(event.next_occurrence).toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status:</span>
                <span
                  className={
                    event.is_overdue ? "text-red-500" : "text-green-500"
                  }
                >
                  {event.is_overdue ? "Overdue" : "Active"}
                </span>
              </div>
            </div>
          </div>

          {/* Attachments */}
          {event.attachments && event.attachments.length > 0 && (
            <div>
              <h3 className="font-semibold mb-2">Attachments</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {event.attachments.map((attachment) => (
                  <a
                    key={attachment.id}
                    href={attachment.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border rounded-lg overflow-hidden hover:shadow-lg transition"
                  >
                    {attachment.mime.startsWith("image/") ? (
                      <img
                        src={attachment.thumb_url || attachment.url}
                        alt={attachment.name}
                        className="w-full h-32 object-cover"
                      />
                    ) : attachment.mime.startsWith("video/") ? (
                      <div className="relative w-full h-32 bg-black flex items-center justify-center">
                        <span className="text-white text-4xl">▶️</span>
                      </div>
                    ) : (
                      <div className="p-4 text-center">
                        <div className="text-2xl mb-2">📎</div>
                        <div className="text-xs truncate">
                          {attachment.name}
                        </div>
                      </div>
                    )}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="p-4 md:p-6 border-t flex flex-col sm:flex-row gap-2 md:gap-3">
          <button
            onClick={handleDelete}
            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 text-sm md:text-base"
          >
            Delete Event
          </button>
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border rounded-lg hover:bg-accent text-sm md:text-base"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// Finished Page
function FinishedPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      const data = await apiClient.listEvents({ include_overdue: true });
      const overdue = data.items.filter((e) => e.is_overdue);
      setEvents(overdue);
    } catch (error) {
      console.error("Failed to load events:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <Link to="/" className="text-2xl font-bold">
            ⏱️ when-end
          </Link>
        </div>
      </header>
      <div className="container mx-auto px-4 py-8">
        <h2 className="text-xl font-bold mb-6">Finished Events</h2>
        {loading ? (
          <div>Loading...</div>
        ) : events.length === 0 ? (
          <div className="text-muted-foreground">No finished events</div>
        ) : (
          <div className="space-y-4">
            {events.map((event) => (
              <div key={event.id} className="p-4 border rounded-lg bg-muted/50">
                <h3 className="font-bold">{event.title}</h3>
                <p className="text-sm text-muted-foreground">Completed</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Share Page
function SharePage() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      apiClient
        .getSharePreview(token)
        .then(setPreview)
        .catch(() => alert("Share link not found"))
        .finally(() => setLoading(false));
    }
  }, [token]);

  const handleImport = async () => {
    if (!token) return;
    try {
      await apiClient.importSharedEvent(token);
      alert("Event imported successfully!");
      navigate("/");
    } catch (error: any) {
      if (error.message.includes("401")) {
        window.location.href = "/api/auth/google/login";
      } else {
        alert("Failed to import event");
      }
    }
  };

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="max-w-md w-full p-6 border rounded-lg">
        <h2 className="text-2xl font-bold mb-4">Shared Event</h2>
        {preview && (
          <>
            <h3 className="text-xl font-semibold mb-2">{preview.title}</h3>
            {preview.description && (
              <p className="text-muted-foreground mb-4">
                {preview.description}
              </p>
            )}
            <p className="text-sm mb-4">
              Date: {new Date(preview.event_date).toLocaleString()}
            </p>
            <button
              onClick={handleImport}
              className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-lg"
            >
              Add to My Events
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
