'use client';

import { useState, useEffect } from 'react';
import { marketingApi, MarketingPixel } from '@/lib/api/marketing';
import { Plus, Trash2, Edit2 } from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';

export function PixelsManager() {
  const { selectedStoreId, isLoading: isStoreLoading } = useStoreContext();
  const [pixels, setPixels] = useState<MarketingPixel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    pixelId: '',
    provider: 'meta' as MarketingPixel['provider'],
    isActive: true,
  });

  const loadPixels = async (storeId: string) => {
    setIsLoading(true);
    try {
      const data = await marketingApi.getPixels(storeId);
      setPixels(data || []);
    } catch (e) {
      console.error('Failed to load pixels', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setPixels([]);
    setIsEditing(false);
    setEditingId(null);
    setFormData({ name: '', pixelId: '', provider: 'meta', isActive: true });
    if (selectedStoreId) void loadPixels(selectedStoreId);
    else setIsLoading(false);
  }, [selectedStoreId]);

  const handleSave = async () => {
    if (!selectedStoreId) return;
    try {
      if (isEditing && editingId) {
        await marketingApi.updatePixel(selectedStoreId, editingId, formData);
      } else {
        await marketingApi.createPixel(selectedStoreId, formData);
      }
      setIsEditing(false);
      setEditingId(null);
      setFormData({ name: '', pixelId: '', provider: 'meta', isActive: true });
      void loadPixels(selectedStoreId);
    } catch (e) {
      console.error('Failed to save pixel', e);
    }
  };

  const handleEdit = (pixel: MarketingPixel) => {
    setFormData({
      name: pixel.name || '',
      pixelId: pixel.pixelId,
      provider: pixel.provider,
      isActive: pixel.isActive,
    });
    setEditingId(pixel.id);
    setIsEditing(true);
  };

  const handleDelete = async (id: string) => {
    if (!selectedStoreId) return;
    if (confirm('Are you sure you want to delete this pixel?')) {
      try {
        await marketingApi.deletePixel(selectedStoreId, id);
        void loadPixels(selectedStoreId);
      } catch (e) {
        console.error('Failed to delete pixel', e);
      }
    }
  };

  const handleToggle = async (pixel: MarketingPixel) => {
    if (!selectedStoreId) return;
    try {
      await marketingApi.updatePixel(selectedStoreId, pixel.id, { isActive: !pixel.isActive });
      void loadPixels(selectedStoreId);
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
                value={formData.provider}
                onChange={(e) => setFormData({ ...formData, provider: e.target.value as MarketingPixel['provider'] })}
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
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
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
                setFormData({ name: '', pixelId: '', provider: 'meta', isActive: true });
              }}>
                Cancel
              </button>
            )}
            <button 
              className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
              onClick={handleSave} disabled={!selectedStoreId || !formData.pixelId || isStoreLoading}>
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
          {!selectedStoreId && !isStoreLoading ? (
            <div className="text-center py-8 text-muted-foreground border rounded-md bg-slate-50">
              Select a Store to manage its pixels.
            </div>
          ) : isLoading || isStoreLoading ? (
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
                      <td className="px-4 py-3 capitalize">{pixel.provider}</td>
                      <td className="px-4 py-3 font-mono text-sm">{pixel.pixelId}</td>
                      <td className="px-4 py-3">
                        <input 
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          checked={pixel.isActive}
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
