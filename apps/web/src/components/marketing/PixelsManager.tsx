'use client';

import { useState, useEffect } from 'react';
import { marketingApi, MarketingPixel } from '@/lib/api/marketing';
import { Plus, Trash2, Edit2 } from 'lucide-react';

export function PixelsManager() {
  const [pixels, setPixels] = useState<MarketingPixel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    pixelId: '',
    platform: 'meta',
    enabled: true
  });

  const loadPixels = async () => {
    setIsLoading(true);
    try {
      const data = await marketingApi.getPixels();
      setPixels(data || []);
    } catch (e) {
      console.error('Failed to load pixels', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPixels();
  }, []);

  const handleSave = async () => {
    try {
      if (isEditing && editingId) {
        await marketingApi.updatePixel(editingId, formData);
      } else {
        await marketingApi.createPixel(formData);
      }
      setIsEditing(false);
      setEditingId(null);
      setFormData({ name: '', pixelId: '', platform: 'meta', enabled: true });
      loadPixels();
    } catch (e) {
      console.error('Failed to save pixel', e);
    }
  };

  const handleEdit = (pixel: MarketingPixel) => {
    setFormData({
      name: pixel.name || '',
      pixelId: pixel.pixelId,
      platform: pixel.platform || 'meta',
      enabled: pixel.enabled
    });
    setEditingId(pixel.id);
    setIsEditing(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this pixel?')) {
      try {
        await marketingApi.deletePixel(id);
        loadPixels();
      } catch (e) {
        console.error('Failed to delete pixel', e);
      }
    }
  };

  const handleToggle = async (pixel: MarketingPixel) => {
    try {
      await marketingApi.updatePixel(pixel.id, { enabled: !pixel.enabled });
      loadPixels();
    } catch (e) {
      console.error('Failed to toggle pixel', e);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="flex flex-col space-y-1.5 p-6">
          <h3 className="font-semibold leading-none tracking-tight">{isEditing ? 'Edit Pixel' : 'Add New Pixel'}</h3>
          <p className="text-sm text-muted-foreground">Configure tracking pixels to monitor ad performance and user events.</p>
        </div>
        <div className="p-6 pt-0 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Pixel Name</label>
              <input 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="e.g. Main Store Meta Pixel" 
                value={formData.name} 
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Platform</label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={formData.platform} 
                onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
              >
                <option value="meta">Meta (Facebook)</option>
                <option value="tiktok">TikTok</option>
                <option value="snapchat">Snapchat</option>
                <option value="google">Google Ads</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Pixel ID</label>
              <input 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="e.g. 1234567890" 
                value={formData.pixelId} 
                onChange={(e) => setFormData({ ...formData, pixelId: e.target.value })}
              />
            </div>
            <div className="flex items-center space-x-2 pt-8">
              <input 
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                checked={formData.enabled}
                onChange={(e) => setFormData({ ...formData, enabled: e.target.checked })}
              />
              <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">Enabled</label>
            </div>
          </div>
          <div className="flex justify-end space-x-2">
            {isEditing && (
              <button 
                className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-10 px-4 py-2"
                onClick={() => {
                setIsEditing(false);
                setEditingId(null);
                setFormData({ name: '', pixelId: '', platform: 'meta', enabled: true });
              }}>
                Cancel
              </button>
            )}
            <button 
              className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
              onClick={handleSave} disabled={!formData.pixelId}>
              {isEditing ? 'Update Pixel' : 'Save Pixel'}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="flex flex-col space-y-1.5 p-6">
          <h3 className="font-semibold leading-none tracking-tight">Configured Pixels</h3>
        </div>
        <div className="p-6 pt-0">
          {isLoading ? (
            <div className="text-center py-4">Loading...</div>
          ) : pixels.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground border rounded-md bg-slate-50">
              No pixels configured yet.
            </div>
          ) : (
            <div className="rounded-md border overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Platform</th>
                    <th className="px-4 py-3 font-medium">Pixel ID</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {pixels.map(pixel => (
                    <tr key={pixel.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3 font-medium">{pixel.name || 'Unnamed Pixel'}</td>
                      <td className="px-4 py-3 capitalize">{pixel.platform}</td>
                      <td className="px-4 py-3 font-mono text-sm">{pixel.pixelId}</td>
                      <td className="px-4 py-3">
                        <input 
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          checked={pixel.enabled} 
                          onChange={() => handleToggle(pixel)}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button 
                          className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground h-10 w-10"
                          onClick={() => handleEdit(pixel)}>
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button 
                          className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 text-red-500 hover:bg-accent hover:text-red-600 h-10 w-10"
                          onClick={() => handleDelete(pixel.id)}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
