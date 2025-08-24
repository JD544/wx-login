import { useEffect, useState } from "react";
import { usePluginApi } from "../../../../func/hooks/useWxpluginAPI";
import { Firestore } from "firebase/firestore";

export const useDB = (): Firestore | undefined => {
  const { awaitRegistration } = usePluginApi();

  const [ firestore, setFirestore ] = useState<Firestore | undefined>(undefined);

  useEffect(() => {
    (async () => {
      try {
        const auth = await awaitRegistration('wx-login');
        
        const firestore: Firestore = auth.methods.find(method => method.name === 'getFirestore')?.method();
        
        if (!firestore) {
          console.error('Firestore instance not found in wx-login plugin');
          return;
        }

        setFirestore(firestore);
      } catch (error) {
        console.error('Error fetching firebase app:', error);
      }
    })();
  }, []);

  return firestore;
}