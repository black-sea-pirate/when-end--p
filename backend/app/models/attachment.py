"""Attachment model."""
from sqlalchemy import Column, String, Integer, Enum, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
import enum
from app.models.base import Base, UUIDMixin, TimestampMixin


class AttachmentKind(str, enum.Enum):
    """Attachment kind enum."""
    IMAGE = "image"
    VIDEO = "video"


class Attachment(Base, UUIDMixin, TimestampMixin):
    """Attachment model for event media files."""
    
    __tablename__ = "attachments"
    
    event_id = Column(UUID(as_uuid=True), ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    kind = Column(Enum(AttachmentKind, values_callable=lambda x: [e.value for e in x]), nullable=False)
    storage_key = Column(String(500), nullable=False)
    mime = Column(String(100), nullable=False)
    size = Column(Integer, nullable=False)
    width = Column(Integer, nullable=True)
    height = Column(Integer, nullable=True)
    duration = Column(Integer, nullable=True)  # Video duration in seconds
    
    # Relationships
    event = relationship("Event", back_populates="attachments")
    
    def __repr__(self) -> str:
        return f"<Attachment(id={self.id}, kind={self.kind}, storage_key={self.storage_key})>"
