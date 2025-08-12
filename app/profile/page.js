'use client';

import { useEffect, useState, useRef } from 'react';
import { auth, db } from '@/lib/firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { useRouter } from 'next/navigation';

// shadcn/ui imports
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ProfilePage() {
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const fileInputRef = useRef();
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.push('/login');
        return;
      }
      const docRef = doc(db, 'users', user.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        setUserData(data);
        setFullName(data.fullName || data.name || '');
        setPhone(data.phone || '');
        setLocation(data.location || '');
      } else {
        setUserData({ email: user.email });
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [router]);

  const handleEdit = () => setEditing(true);

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const user = auth.currentUser;
    if (!user) {
      alert("You must be logged in to upload a profile image.");
      setImageUploading(false);
      return;
    }
    setImageUploading(true);
    try {
      const base64String = await resizeImage(file, 300);
      if (base64String.length > 900000) {
        alert('Image is still too large. Please choose a smaller image.');
        setImageUploading(false);
        return;
      }
      await updateDoc(doc(db, 'users', user.uid), { photoBase64: base64String });
      setUserData((prev) => ({ ...prev, photoBase64: base64String }));
    } catch (err) {
      console.error("Image upload error:", err);
      alert('Failed to upload image');
    }
    setImageUploading(false);
  };

  const handleSave = async () => {
    const user = auth.currentUser;
    if (!user) return;
    await updateDoc(doc(db, 'users', user.uid), {
      fullName,
      phone,
      location,
    });
    setUserData((prev) => ({
      ...prev,
      fullName,
      phone,
      location,
    }));
    setEditing(false);
  };

  function resizeImage(file, maxSize = 300) {
    return new Promise((resolve, reject) => {
      const img = document.createElement('img');
      const reader = new FileReader();
      reader.onload = (e) => {
        img.src = e.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > maxSize) {
              height *= maxSize / width;
              width = maxSize;
            }
          } else {
            if (height > maxSize) {
              width *= maxSize / height;
              height = maxSize;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.onerror = reject;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-white to-green-100">
        <div className="flex flex-col items-center">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-4 text-lg font-semibold text-gray-700">Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-100 text-black via-white to-green-100 px-4 py-6">
      <Card className="max-w-xl mx-auto p-6 rounded-lg shadow-md">
        <CardHeader>
          <h2 className="text-2xl font-semibold text-gray-800 mb-4">Buyer Profile</h2>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4 mb-6">
            <div className="relative">
              <img
                src={userData.photoBase64 || '/default-avatar.png'}
                alt="Profile"
                className="w-20 h-20 rounded-full object-cover border"
              />
              {editing && (
                <>
                  <Input
                    type="file"
                    accept="image/*"
                    ref={fileInputRef}
                    className="hidden"
                    onChange={handleImageChange}
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="absolute bottom-0 right-0 bg-blue-600 text-white rounded-full p-1 text-xs"
                    onClick={() => fileInputRef.current.click()}
                    disabled={imageUploading}
                    title="Change profile image"
                  >
                    {imageUploading ? "..." : "✏️"}
                  </Button>
                </>
              )}
            </div>
            <div>
              <p className="text-lg font-medium">
                {userData.fullName || userData.name || 'Anonymous Buyer'}
              </p>
              <p className="text-sm text-gray-500">{userData.email}</p>
            </div>
          </div>

          <div className="space-y-2">
            <div>
              <span className="font-medium">Phone:</span>{' '}
              {editing ? (
                <Input
                  type="tel"
                  className="w-40"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                />
              ) : (
                userData.phone || 'Not Provided'
              )}
            </div>
            <div>
              <span className="font-medium">Location:</span>{' '}
              {editing ? (
                <Input
                  type="text"
                  className="w-40"
                  value={location}
                  onChange={e => setLocation(e.target.value)}
                />
              ) : (
                userData.location || 'Not Set'
              )}
            </div>
            <div>
              <span className="font-medium">Role:</span>{' '}
              {userData.role || 'buyer'}
            </div>
          </div>

          {editing ? (
            <Button
              className="mt-6 w-full bg-green-600 hover:bg-green-700 text-white"
              onClick={handleSave}
              disabled={imageUploading}
            >
              {imageUploading ? "Saving..." : "Save Changes"}
            </Button>
          ) : (
            <Button
              className="mt-6 w-full bg-blue-600 hover:bg-blue-700 text-white"
              onClick={handleEdit}
            >
              Edit Profile
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}