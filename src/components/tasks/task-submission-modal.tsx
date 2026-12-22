'use client';

import { useState } from 'react';
import {
  FaFileLines,
  FaLink,
  FaPlus,
  FaTrash,
  FaXmark,
} from 'react-icons/fa6';
import { Button } from '@/components/ui/button';

interface TaskSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: { description: string; links: string[] }) => Promise<void>;
  taskTitle: string;
  taskId?: string;
}

export function TaskSubmissionModal({
  isOpen,
  onClose,
  onSubmit,
  taskTitle,
  taskId,
}: TaskSubmissionModalProps) {
  const [description, setDescription] = useState('');
  const [links, setLinks] = useState<string[]>(['']);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleAddLink = () => {
    setLinks([...links, '']);
  };

  const handleRemoveLink = (index: number) => {
    setLinks(links.filter((_, i) => i !== index));
  };

  const handleLinkChange = (index: number, value: string) => {
    const newLinks = [...links];
    newLinks[index] = value;
    setLinks(newLinks);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!description.trim()) {
      setError('Please provide a description of your work');
      return;
    }

    setIsSubmitting(true);
    try {
      // Filter out empty links
      const validLinks = links.filter((link) => link.trim() !== '');

      // Upload attached video/image/document files first if provided
      if (taskId && selectedFiles.length > 0) {
        const fd = new FormData();
        for (const file of selectedFiles) {
          fd.append('files', file);
        }
        const uploadRes = await fetch(`/api/tasks/${taskId}/upload`, {
          method: 'POST',
          body: fd,
        });
        if (!uploadRes.ok) {
          const body = await uploadRes.json().catch(() => ({}));
          throw new Error(body.error || 'File upload failed');
        }
        const uploadData = (await uploadRes.json()) as {
          files?: { url: string }[];
        };
        for (const f of uploadData.files ?? []) {
          validLinks.push(`${window.location.origin}${f.url}`);
        }
      }

      await onSubmit({ description, links: validLinks });
      
      // Reset form
      setDescription('');
      setLinks(['']);
      setSelectedFiles([]);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to submit task. Please try again.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
      <div className="w-full max-w-2xl bg-white rounded-lg shadow-lg">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-gray-200 p-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              Submit Task for Review
            </h2>
            <p className="text-sm text-gray-600 mt-1">{taskTitle}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 transition"
            disabled={isSubmitting}
          >
            <FaXmark className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-6">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
                {error}
              </div>
            )}

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Work Description <span className="text-red-500">*</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what you accomplished, challenges faced, and any notes for the reviewer..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-32 resize-y"
                disabled={isSubmitting}
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                Provide details about the work completed, decisions made, and any context the reviewer should know.
              </p>
            </div>

            {/* Links/Attachments */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Attachments & Links
              </label>
              <div className="space-y-3">
                {links.map((link, index) => (
                  <div key={index} className="flex gap-2">
                    <div className="flex-1 relative">
                      <FaLink className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input
                        type="url"
                        value={link}
                        onChange={(e) => handleLinkChange(index, e.target.value)}
                        placeholder="https://example.com/image.jpg or document link"
                        className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        disabled={isSubmitting}
                      />
                    </div>
                    {links.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLink(index)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition"
                        disabled={isSubmitting}
                      >
                        <FaTrash className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAddLink}
                className="mt-3 flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                disabled={isSubmitting}
              >
                <FaPlus className="h-4 w-4" />
                Add Another Link
              </button>
              <p className="text-xs text-gray-500 mt-2">
                Add links to images, documents, websites, or any resources related to this task.
              </p>
            </div>

            {/* File / Video Upload */}
            {taskId && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Upload Files (Video, Image, Screenshot, PDF, ZIP — max 50 MB each)
                </label>
                <input
                  type="file"
                  multiple
                  accept="video/mp4,video/webm,video/quicktime,image/png,image/jpeg,image/webp,application/pdf,application/zip,.docx,.xlsx,.txt,.csv"
                  disabled={isSubmitting}
                  onChange={(e) =>
                    setSelectedFiles(Array.from(e.target.files ?? []))
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs file:mr-2 file:rounded file:border-0 file:bg-blue-600 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-white"
                />
                {selectedFiles.length > 0 && (
                  <p className="mt-1.5 text-xs text-blue-700 font-medium">
                    {selectedFiles.length} file(s) ready to upload:{' '}
                    {selectedFiles.map((f) => f.name).join(', ')}
                  </p>
                )}
              </div>
            )}

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex gap-3">
                <div className="flex-shrink-0">
                  <FaFileLines className="h-5 w-5 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-medium text-blue-900 mb-1">
                    What happens next?
                  </h4>
                  <p className="text-xs text-blue-700">
                    Your task will be submitted for review. The reviewer will be notified and can
                    approve your work or request changes. You can still add comments after submission.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-gray-200 p-6 flex gap-3 justify-end bg-gray-50 rounded-b-lg">
            <Button
              type="button"
              onClick={onClose}
              variant="outline"
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-green-600 hover:bg-green-700"
              disabled={isSubmitting || !description.trim()}
            >
              {isSubmitting ? 'Submitting...' : 'Submit for Review'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
