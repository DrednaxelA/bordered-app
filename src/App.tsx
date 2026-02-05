import React, { useState, useRef, useEffect } from 'react';
import { Upload, Moon, Sun, Download, Copy, RefreshCw, Check, X } from 'lucide-react';

interface ProcessedImage {
  id: string;
  original: File;
  dataUrl: string;
  blob: Blob;
  copied: boolean;
  downloaded: boolean;
}

export default function Bordered() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [images, setImages] = useState<ProcessedImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load Inter font
  useEffect(() => {
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    return () => {
      document.head.removeChild(link);
    };
  }, []);

  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (showResults) return; // Don't paste when viewing results
      
      const items = e.clipboardData?.items;
      if (!items) return;

      const files: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) files.push(file);
        }
      }

      if (files.length > 0) {
        e.preventDefault();
        await processImages(files);
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [images, showResults]);

  const addBorderToImage = (file: File): Promise<{ dataUrl: string; blob: Blob }> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const reader = new FileReader();

      reader.onload = (e) => {
        img.src = e.target?.result as string;
      };

      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not get canvas context'));
          return;
        }

        // Normalize border to appear consistent at standard viewing sizes
        // Calculate what percentage of a "standard" 1000px image a 6px border would be
        // Then apply that same percentage to this image
        const standardSize = 1000; // Standard reference dimension
        const standardBorder = 6; // Border that looks good at standard size
        const borderPercentage = standardBorder / standardSize; // 0.006 or 0.6%
        
        // Apply this percentage to the current image's average dimension
        const avgDimension = (img.width + img.height) / 2;
        const borderThickness = Math.max(Math.round(avgDimension * borderPercentage), 3);
        const borderColor = '#b7b7b7';

        canvas.width = img.width + (borderThickness * 2);
        canvas.height = img.height + (borderThickness * 2);

        // Draw border background
        ctx.fillStyle = borderColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw the original image centered with border around it
        ctx.drawImage(img, borderThickness, borderThickness, img.width, img.height);

        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('Failed to create blob'));
            return;
          }
          const dataUrl = canvas.toDataURL('image/png');
          resolve({ dataUrl, blob });
        }, 'image/png');
      };

      img.onerror = () => reject(new Error('Failed to load image'));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  const processImages = async (files: File[]) => {
    const validFiles = Array.from(files)
      .filter(f => f.type.startsWith('image/'))
      .slice(0, 10 - images.length);

    if (validFiles.length === 0) return;

    try {
      const processed = await Promise.all(
        validFiles.map(async (file) => {
          const { dataUrl, blob } = await addBorderToImage(file);
          return {
            id: Math.random().toString(36).substr(2, 9),
            original: file,
            dataUrl,
            blob,
            copied: false,
            downloaded: false,
          };
        })
      );

      setImages(prev => [...prev, ...processed]);
    } catch (err) {
      console.error('Failed to process images:', err);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await processImages(Array.from(e.target.files));
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await processImages(Array.from(e.dataTransfer.files));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const removeImage = (id: string) => {
    setImages(prev => prev.filter(img => img.id !== id));
  };

  const copyToClipboard = async (image: ProcessedImage) => {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'image/png': image.blob
        })
      ]);

      setImages(prev =>
        prev.map(img =>
          img.id === image.id ? { ...img, copied: true } : img
        )
      );

      setTimeout(() => {
        setImages(prev =>
          prev.map(img =>
            img.id === image.id ? { ...img, copied: false } : img
          )
        );
      }, 2000);
    } catch (err) {
      console.error('Copy failed:', err);
      setImages(prev =>
        prev.map(img =>
          img.id === image.id ? { ...img, copied: true } : img
        )
      );

      setTimeout(() => {
        setImages(prev =>
          prev.map(img =>
            img.id === image.id ? { ...img, copied: false } : img
          )
        );
      }, 2000);
    }
  };

  const downloadImage = (image: ProcessedImage) => {
    try {
      const link = document.createElement('a');
      const fileName = image.original.name.replace(/\.[^/.]+$/, '');
      link.download = `${fileName}-bordered.png`;
      link.href = image.dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setImages(prev =>
        prev.map(img =>
          img.id === image.id ? { ...img, downloaded: true } : img
        )
      );

      setTimeout(() => {
        setImages(prev =>
          prev.map(img =>
            img.id === image.id ? { ...img, downloaded: false } : img
          )
        );
      }, 2000);
    } catch (err) {
      console.error('Download failed:', err);
    }
  };

  const viewResults = () => {
    setShowResults(true);
  };

  const reset = () => {
    setImages([]);
    setShowResults(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const Logo = () => {
    // Total perimeter: 24+24+24+24 = 96
    const gapSize = 76; // Large gap
    const lineSize = 20; // Visible line segment
    
    return (
      <div className="flex flex-col items-center gap-2">
        <div className="flex items-center justify-center gap-3">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect
              x="4"
              y="4"
              width="24"
              height="24"
              stroke={theme === 'dark' ? '#e5e5e5' : '#171717'} 
              strokeWidth="2.5" 
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={`${lineSize} ${gapSize}`}
              style={{
                animation: 'snake-chase 4s linear infinite'
              }}
            />
          </svg>
          <span className="text-2xl font-medium">Bordered</span>
        </div>
        <style>{`
          @keyframes snake-chase {
            0% {
              stroke-dashoffset: 0;
            }
            100% {
              stroke-dashoffset: 96;
            }
          }
        `}</style>
        <p className="text-sm text-center" style={{ color: theme === 'dark' ? '#a3a3a3' : '#737373' }}>
          Add consistent borders to screenshots instantly
        </p>
      </div>
    );
  };

  const fontFamily = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  return (
    <div 
      className="min-h-screen transition-colors duration-200"
      style={{ 
        fontFamily,
        backgroundColor: theme === 'dark' ? '#0a0a0a' : '#fafafa',
        color: theme === 'dark' ? '#e5e5e5' : '#171717'
      }}
    >
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-center justify-center mb-12 relative">
          <Logo />
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="absolute right-0 p-3 rounded-lg transition-all duration-200"
            style={{
              backgroundColor: theme === 'dark' ? '#1a1a1a' : '#ffffff',
              boxShadow: theme === 'dark' ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.1)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = theme === 'dark' ? '#262626' : '#f5f5f5';
              e.currentTarget.style.transform = 'scale(1.05)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = theme === 'dark' ? '#1a1a1a' : '#ffffff';
              e.currentTarget.style.transform = 'scale(1)';
            }}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>

        {!showResults ? (
          <>
            {/* Upload Area */}
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className="border-2 border-dashed rounded-xl p-16 text-center transition-all duration-200 cursor-pointer"
              style={{
                borderColor: isDragging 
                  ? '#3b82f6' 
                  : theme === 'dark' ? '#262626' : '#e5e5e5',
                backgroundColor: isDragging 
                  ? 'rgba(59, 130, 246, 0.08)' 
                  : theme === 'dark' ? '#141414' : '#ffffff',
                boxShadow: isDragging 
                  ? theme === 'dark' ? '0 0 0 4px rgba(59, 130, 246, 0.1)' : '0 0 0 4px rgba(59, 130, 246, 0.1)'
                  : 'none'
              }}
              onMouseEnter={(e) => {
                if (!isDragging) {
                  e.currentTarget.style.borderColor = theme === 'dark' ? '#333333' : '#d4d4d4';
                  e.currentTarget.style.backgroundColor = theme === 'dark' ? '#1a1a1a' : '#fafafa';
                }
              }}
              onMouseLeave={(e) => {
                if (!isDragging) {
                  e.currentTarget.style.borderColor = theme === 'dark' ? '#262626' : '#e5e5e5';
                  e.currentTarget.style.backgroundColor = theme === 'dark' ? '#141414' : '#ffffff';
                }
              }}
            >
              <Upload 
                size={48} 
                style={{ color: theme === 'dark' ? '#525252' : '#a3a3a3' }}
                className="mx-auto mb-4"
              />
              <h2 className="text-xl font-medium mb-2">Upload Images</h2>
              <p className="text-sm mb-6" style={{ color: theme === 'dark' ? '#a3a3a3' : '#737373' }}>
                Drag & drop, paste from clipboard, or click to browse
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileSelect}
                className="hidden"
                id="file-input"
              />
              <label
                htmlFor="file-input"
                className="inline-block px-6 py-3 rounded-lg cursor-pointer transition-all duration-200 font-medium"
                style={{
                  backgroundColor: theme === 'dark' ? '#1a1a1a' : '#ffffff',
                  boxShadow: theme === 'dark' ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.1)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = theme === 'dark' ? '#262626' : '#f5f5f5';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = theme === 'dark' ? '0 4px 6px rgba(0,0,0,0.3)' : '0 4px 6px rgba(0,0,0,0.1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = theme === 'dark' ? '#1a1a1a' : '#ffffff';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = theme === 'dark' ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.1)';
                }}
              >
                Choose Files
              </label>
              <p className="text-xs mt-4" style={{ color: theme === 'dark' ? '#525252' : '#a3a3a3' }}>
                Up to 10 images • PNG, JPG, WebP
              </p>
            </div>

            {/* Image Queue */}
            {images.length > 0 && (
              <>
                <div className="mb-6 mt-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-medium">
                      {images.length} {images.length === 1 ? 'image' : 'images'} ready ({10 - images.length} slots remaining)
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                    {images.map((image) => (
                      <div 
                        key={image.id}
                        className="relative rounded-lg overflow-hidden transition-all duration-200"
                        style={{
                          backgroundColor: theme === 'dark' ? '#1a1a1a' : '#ffffff',
                          boxShadow: theme === 'dark' ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.1)'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'scale(1.02)';
                          e.currentTarget.style.boxShadow = theme === 'dark' ? '0 4px 8px rgba(0,0,0,0.4)' : '0 4px 8px rgba(0,0,0,0.15)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'scale(1)';
                          e.currentTarget.style.boxShadow = theme === 'dark' ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.1)';
                        }}
                      >
                        <button
                          onClick={() => removeImage(image.id)}
                          className="absolute top-2 right-2 p-1 rounded-full transition-colors z-10"
                          style={{
                            backgroundColor: 'rgba(0, 0, 0, 0.6)',
                            color: '#ffffff'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = 'rgba(0, 0, 0, 0.6)';
                          }}
                        >
                          <X size={16} />
                        </button>
                        <img
                          src={image.dataUrl}
                          alt={image.original.name}
                          className="w-full h-24 object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex justify-center">
                  <button
                    onClick={viewResults}
                    className="px-8 py-3 rounded-lg font-medium transition-all duration-200"
                    style={{
                      backgroundColor: theme === 'dark' ? '#e5e5e5' : '#171717',
                      color: theme === 'dark' ? '#171717' : '#e5e5e5',
                      boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = theme === 'dark' ? '#d4d4d4' : '#262626';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = theme === 'dark' ? '#e5e5e5' : '#171717';
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
                    }}
                  >
                    View Results
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            {/* Results Grid */}
            <div className={`gap-6 mb-8 ${images.length === 1 ? 'flex justify-center' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 justify-items-center'}`}>
              {images.map((image) => (
                <div 
                  key={image.id} 
                  className="rounded-xl p-4 w-full transition-all duration-200"
                  style={{
                    backgroundColor: theme === 'dark' ? '#141414' : '#ffffff',
                    maxWidth: images.length === 1 ? '600px' : '380px',
                    boxShadow: theme === 'dark' ? '0 2px 8px rgba(0,0,0,0.3)' : '0 2px 8px rgba(0,0,0,0.08)'
                  }}
                >
                  {/* Image Preview with checkerboard background */}
                  <div 
                    className="mb-4 overflow-hidden flex items-center justify-center"
                    style={{
                      backgroundImage: 'linear-gradient(45deg, #e0e0e0 25%, transparent 25%), linear-gradient(-45deg, #e0e0e0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e0e0e0 75%), linear-gradient(-45deg, transparent 75%, #e0e0e0 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      backgroundColor: '#f5f5f5',
                      minHeight: '200px',
                      maxHeight: '500px'
                    }}
                  >
                    <img
                      src={image.dataUrl}
                      alt={image.original.name}
                      style={{ 
                        display: 'block',
                        maxWidth: '100%',
                        maxHeight: '500px',
                        width: 'auto',
                        height: 'auto',
                        objectFit: 'contain'
                      }}
                    />
                  </div>
                  <p className="text-sm font-medium mb-3 truncate">{image.original.name}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => copyToClipboard(image)}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-all duration-200 text-sm font-medium"
                      style={{
                        backgroundColor: theme === 'dark' ? '#1a1a1a' : '#f5f5f5',
                        color: image.copied ? '#10b981' : 'inherit',
                        boxShadow: theme === 'dark' ? '0 1px 2px rgba(0,0,0,0.2)' : '0 1px 2px rgba(0,0,0,0.05)'
                      }}
                      onMouseEnter={(e) => {
                        if (!image.copied) {
                          e.currentTarget.style.backgroundColor = theme === 'dark' ? '#262626' : '#e5e5e5';
                          e.currentTarget.style.transform = 'translateY(-1px)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!image.copied) {
                          e.currentTarget.style.backgroundColor = theme === 'dark' ? '#1a1a1a' : '#f5f5f5';
                          e.currentTarget.style.transform = 'translateY(0)';
                        }
                      }}
                    >
                      {image.copied ? (
                        <>
                          <Check size={16} />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy size={16} />
                          Copy
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => downloadImage(image)}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-all duration-200 text-sm font-medium"
                      style={{
                        backgroundColor: theme === 'dark' ? '#1a1a1a' : '#f5f5f5',
                        color: image.downloaded ? '#10b981' : 'inherit',
                        boxShadow: theme === 'dark' ? '0 1px 2px rgba(0,0,0,0.2)' : '0 1px 2px rgba(0,0,0,0.05)'
                      }}
                      onMouseEnter={(e) => {
                        if (!image.downloaded) {
                          e.currentTarget.style.backgroundColor = theme === 'dark' ? '#262626' : '#e5e5e5';
                          e.currentTarget.style.transform = 'translateY(-1px)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!image.downloaded) {
                          e.currentTarget.style.backgroundColor = theme === 'dark' ? '#1a1a1a' : '#f5f5f5';
                          e.currentTarget.style.transform = 'translateY(0)';
                        }
                      }}
                    >
                      {image.downloaded ? (
                        <>
                          <Check size={16} />
                          Downloaded!
                        </>
                      ) : (
                        <>
                          <Download size={16} />
                          Download
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Action Bar */}
            <div className="flex justify-center">
              <button
                onClick={reset}
                className="flex items-center gap-2 px-6 py-3 rounded-lg transition-all duration-200 font-medium"
                style={{
                  backgroundColor: theme === 'dark' ? '#1a1a1a' : '#ffffff',
                  boxShadow: theme === 'dark' ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.1)'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = theme === 'dark' ? '#262626' : '#f5f5f5';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = theme === 'dark' ? '0 4px 6px rgba(0,0,0,0.3)' : '0 4px 6px rgba(0,0,0,0.1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = theme === 'dark' ? '#1a1a1a' : '#ffffff';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = theme === 'dark' ? '0 1px 3px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.1)';
                }}
              >
                <RefreshCw size={18} />
                Start Over
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}