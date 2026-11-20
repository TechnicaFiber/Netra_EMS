# Builds the RF-DETR-Seg mask reader for DeepStream (nvinfer custom parser).
#   make -C parser            (on the Jetson or inside the DeepStream container)
DS_DIR   ?= /opt/nvidia/deepstream/deepstream
CUDA_DIR ?= /usr/local/cuda
CXXFLAGS := -O2 -shared -fPIC -std=c++14 -I$(DS_DIR)/sources/includes -I$(CUDA_DIR)/include

libnvdsparse_rfdetr_seg_mask.so: nvdsparse_rfdetr_seg_mask.cpp
	$(CXX) $(CXXFLAGS) -o $@ $<

clean:
	rm -f libnvdsparse_rfdetr_seg_mask.so
